// Everything that changes boards, columns and cards: shown at once, saved after, undone when saving fails, and offered to
// be undone where a slip would be a nuisance.
import { arrange, cleanName, columnOf, insertAt, labelOf, makeBoard, MAX_BOARDS, MAX_COLUMNS, moveLabels, newId, restoreLabels, sorted, splitCard, withLabels } from './board.js';
import { append, tick } from './checklist.js';
import { compareText, momentText, t, titleOf, tn } from './i18n.js';
import { labels, notes, ui } from './notes-sdk.js';
import { canEdit, enqueue, isShown, keepOrder, keepView, openBoard, problem, refresh, render, reorder, saved, state, touched } from './state.js';
import { changeBoards, tidy } from './store.js';
import { hideSnack, snack } from './ui.js';

// ---- Cards -----------------------------------------------------------------------------------------------------------

/** Where cards are now, to put them back: [{ id, card, column, at }] */
const places = (ids) => Object.entries(state.lists).flatMap(([column, list]) => list.flatMap((id, at) => (ids.includes(id) ? [{ id, card: state.cards.get(id), column, at }] : [])));
const takeOut = (ids, lists = state.lists) => {
  for (const c of Object.keys(lists)) lists[c] = lists[c].filter((id) => !ids.includes(id));
};
const remove = (ids) => {
  takeOut(ids);
  ids.forEach((id) => state.cards.delete(id));
};
function putBack(was) {
  takeOut(was.map((p) => p.id));
  for (const p of was) {
    if (!state.lists[p.column]) continue; // the column (or the whole board) isn't there any more
    state.cards.set(p.id, { ...(state.cards.get(p.id) || p.card), tags: p.card.tags, saving: state.cards.get(p.id)?.saving });
    state.lists[p.column].splice(p.at, 0, p.id);
  }
}
const patch = (id, fields) => state.cards.has(id) && state.cards.set(id, { ...state.cards.get(id), ...fields });
const wait = (ids) => ids.forEach((id) => patch(id, { saving: (state.cards.get(id)?.saving || 0) + 1 }));
/** What is known of a card's text: `content` is what it says here, `base` what the server had last. */
const known = (n) => ({ content: n.content, base: { content: n.content, updated_at: n.updated_at } });
/** A change to a card is saved (or not). What the server says of it counts once nothing newer is on its way. */
function done(ids, notes = []) {
  const byId = new Map(notes.map((n) => [n.id, n]));
  for (const id of ids) {
    const saving = Math.max(0, (state.cards.get(id)?.saving || 0) - 1);
    const n = byId.get(id);
    patch(id, { ...(n && (saving ? { updated_at: n.updated_at } : n)), ...(n?.content != null && { base: known(n).base }), saving });
  }
}

let failures = 0; // changes that couldn't be saved
const PAGE = 200; // as many as one call takes
/**
 * Change how cards are organised (notes.updateMany). local() shows it at once and revert() takes it back; text and undo
 * make the message afterwards. Resolves with whether it was saved.
 */
async function organise(ids, fields, { local, revert, text, undo, landed, failed = t("Couldn't save that. Try again.") }) {
  touched();
  local?.();
  wait(ids);
  render({ landed });
  if (text) snack(text, undo && { action: t('Undo'), onAction: undo });
  try {
    const saved = [];
    let lost = 0;
    await enqueue(async () => {
      for (let i = 0; i < ids.length; i += PAGE) {
        const r = await notes.updateMany(ids.slice(i, i + PAGE), fields);
        saved.push(...r.notes);
        lost += r.failed.length;
      }
    }, ids);
    done(ids, saved);
    render();
    if (lost) {
      snack(t('Some cards changed somewhere else. The board is up to date now.'));
      refresh();
    }
    return !lost;
  } catch (e) {
    failures++;
    done(ids);
    revert?.();
    render();
    snack(problem(e, failed));
    refresh();
    return false;
  }
}

/** Put cards in a column, the first at place `at` among the cards that show (at the end without it). */
export function moveCards(ids, column, at, { undoable = false, landed } = {}) {
  const { board } = state;
  const was = places(ids);
  const added = ids.filter((id) => !was.some((p) => p.id === id)); // from off the board
  const cards = ids.map((id) => state.cards.get(id));
  const place = () => {
    takeOut(ids);
    ids.forEach((id, i) => (state.lists[column.id] = insertAt(state.lists[column.id], id, at == null ? Infinity : at + i, isShown)));
  };
  // Only its place in the column?
  if (!added.length && cards.every((c) => board.columns[columnOf(board, c.tags)]?.id === column.id)) {
    place();
    render({ landed });
    keepOrder();
    return Promise.resolve(true);
  }
  const fields = moveLabels(board, cards, column);
  const moved = organise(ids, fields, {
    local: () => {
      place();
      for (const c of cards) patch(c.id, { tags: withLabels(c.tags, fields) });
    },
    revert: () => takeBack(board, was, added),
    landed,
    text: undoable && (ids.length === 1 ? t('Moved to {column}', { column: column.name }) : tn(ids.length, 'Moved {n} card to {column}', 'Moved {n} cards to {column}', { column: column.name })),
    undo: undoable && (() => undo(board, was, (now) => restoreLabels([board], was.map((p) => p.card), now))),
    failed: t("Couldn't move the card. Try again."),
  });
  keepOrder();
  return moved;
}

/** A move that wasn't saved: the cards go back, on whatever board shows by now. */
function takeBack(board, was, added = []) {
  if (state.board.id === board.id) remove(added);
  reorder(board, (lists) => {
    if (lists === state.lists) return putBack(was);
    takeOut(was.map((p) => p.id), lists);
    was.forEach((p) => lists[p.column]?.splice(p.at, 0, p.id));
  });
}
/** Undo: the cards of a board go back to where they were, whatever happened to them since. back(cards): the change to
 *  their notes, from how they are now. */
function undo(board, was, back) {
  const ids = was.map((p) => p.id);
  const now = places(ids);
  const fields = back(ids.map((id, i) => state.cards.get(id) || was[i].card));
  const here = state.board;
  organise(ids, fields, {
    local: () => {
      if (here.id !== board.id) remove(now.filter((p) => columnOf(here, withLabels(p.card.tags, fields)) < 0).map((p) => p.id));
      takeBack(board, was);
    },
    revert: () => {
      if (state.board.id !== here.id) return;
      remove(ids);
      putBack(now);
      keepOrder();
    },
  });
}

/** Take cards off this board: into the archive, out of their column, or to another board. back: see undo(). */
function leave(ids, fields, back, text) {
  const { board } = state;
  const was = places(ids);
  const left = organise(ids, fields, { local: () => remove(ids), revert: () => takeBack(board, was), text, undo: text && (() => undo(board, was, back)) });
  keepOrder();
  return left;
}
const oneOrMany = (ids, one, some) => (ids.length === 1 ? one(titleOf(state.cards.get(ids[0]))) : some(ids.length));
export const archive = (ids) =>
  leave(ids, { archived: true }, () => ({ archived: false }), oneOrMany(ids, (title) => t('Archived “{title}”', { title }), (n) => tn(n, 'Archived {n} card', 'Archived {n} cards')));
export function takeOff(ids) {
  const { board } = state;
  const cards = ids.map((id) => state.cards.get(id));
  return leave(ids, moveLabels(board, cards, null), (now) => restoreLabels([board], cards, now), oneOrMany(ids, (title) => t('Took “{title}” off the board', { title }), (n) => tn(n, 'Took {n} card off the board', 'Took {n} cards off the board')));
}
export function toBoard(id, board, column) {
  const card = state.cards.get(id);
  const from = state.board;
  const off = moveLabels(from, [card], null);
  const on = moveLabels(board, [card], column);
  const fields = { add_labels: on.add_labels, remove_labels: [...off.remove_labels, ...on.remove_labels] };
  return leave([id], fields, (now) => restoreLabels([from, board], [card], now), t('Moved to {column} on {board}', { column: column.name, board: board.name }));
}

export function setColor(id, color) {
  const { color: was } = state.cards.get(id);
  return organise([id], { color }, { local: () => patch(id, { color }), revert: () => patch(id, { color: was }) });
}
export function setDate(id, reminder_at) {
  const { reminder_at: was } = state.cards.get(id);
  const undo = () => organise([id], { reminder_at: was }, { local: () => patch(id, { reminder_at: was }), revert: () => patch(id, { reminder_at }) });
  return organise([id], { reminder_at }, { local: () => patch(id, { reminder_at }), revert: () => patch(id, { reminder_at: was }), text: reminder_at ? t('Reminder set: {date}', { date: momentText(reminder_at) }) : t('Date removed'), undo });
}

/** Change a card's own text: shown at once, saved with save(). Resolves with the note, or null. */
async function write(id, local, revert, save, failed) {
  touched();
  local();
  wait([id]);
  render();
  try {
    const n = await enqueue(save, [id]);
    done([id], [n]);
    render();
    return n;
  } catch (e) {
    failures++;
    done([id]);
    revert();
    render();
    snack(problem(e, failed));
    refresh();
    return null;
  }
}
export function rename(id, title) {
  const { title: was } = state.cards.get(id);
  if (title === (was || '').trim()) return render();
  return write(id, () => patch(id, { title }), () => patch(id, { title: was }), () => notes.update(id, { title }), t("Couldn't rename the card. Try again."));
}

/** Fetch the text of a card whose checklist is open. */
export async function readText(id) {
  const n = await notes.get(id);
  if (state.cards.get(id)?.saving) return;
  patch(id, known(n));
  render();
}
const edits = new Map(); // note id -> { list, saved }: changes to its text that haven't left yet
/** Change the text of a card. The change is made on what the server had last, so it never takes back what someone else
 *  wrote meanwhile. Ones made while another is on its way go together. */
function changeText(id, edit, tasks) {
  const next = edit(state.cards.get(id).content);
  if (next == null) return readText(id);
  const waiting = edits.get(id);
  if (waiting) {
    waiting.list.push(edit);
    touched();
    patch(id, { content: next, tasks });
    render();
    return waiting.saved;
  }
  const mine = { list: [edit] };
  edits.set(id, mine);
  mine.saved = write(
    id,
    () => patch(id, { content: next, tasks }),
    () => patch(id, { content: state.cards.get(id)?.base?.content }),
    async () => {
      let base;
      try {
        base = state.cards.get(id)?.base || known(await notes.get(id)).base;
      } finally {
        edits.delete(id); // what is changed from here on goes with the next one
      }
      const n = await notes.change({ id, ...base }, (now) => {
        const content = mine.list.reduce((text, change) => change(text) ?? text, now.content);
        return content === now.content ? null : { content };
      });
      patch(id, { base: known(n).base });
      return n;
    },
    t("Couldn't change the checklist. Try again."),
  );
  return mine.saved;
}
export function tickItem(id, item, on) {
  const { tasks } = state.cards.get(id);
  return changeText(id, (content) => tick(content, item, on), { total: tasks?.total || 1, done: (tasks?.done || 0) + (on ? 1 : -1) });
}
export function addItem(id, text) {
  const { tasks } = state.cards.get(id);
  return changeText(id, (content) => append(content, text), { done: tasks?.done || 0, total: (tasks?.total || 0) + 1 });
}

/** A new note as a card at the end of a column. Until the server has it, it is one of the `drafts`. */
export function addCard(column, text) {
  const { board } = state;
  const { title, content } = splitCard(text);
  const id = `new-${newId()}`;
  const card = { id, title, excerpt: content.replace(/\s+/g, ' ').slice(0, 200), tags: [labelOf(board, column)], temp: true, permission: 'owner' };
  state.drafts.set(id, { board: board.id, column: column.id, card, content });
  state.cards.set(id, card);
  state.lists[column.id].push(id);
  if (state.adding) state.adding.last = id;
  return send(id);
}
const patchDraft = (id, fields) => {
  const d = state.drafts.get(id);
  d.card = { ...d.card, ...fields };
  if (state.cards.has(id)) state.cards.set(id, d.card);
  render();
};
async function send(id) {
  const { card, content, ...at } = state.drafts.get(id);
  touched();
  patchDraft(id, { saving: 1, failed: false });
  try {
    const n = await enqueue(() => {
      // (Its column may have another name by now.)
      const board = state.boards.find((b) => b.id === at.board);
      const column = board?.columns.find((c) => c.id === at.column);
      return notes.create({ title: card.title, content, tags: column ? [labelOf(board, column)] : card.tags });
    }, [id]);
    state.drafts.delete(id);
    if (state.cards.delete(id)) state.cards.set(n.id, { excerpt: card.excerpt, ...n, ...known(n), was: id }); // the same card on screen
    if (state.adding?.last === id) state.adding.last = n.id;
    reorder({ id: at.board }, (lists) => {
      const list = lists[at.column];
      if (list?.includes(id)) list[list.indexOf(id)] = n.id;
      else list?.push(n.id);
    });
    render();
  } catch (e) {
    // It stays on the board, to try again.
    patchDraft(id, { saving: 0, failed: true });
    said = snack(problem(e, t("Couldn't add the card. Try again.")), { action: t('Try again'), onAction: () => sendAgain() });
  }
  if (!unsent().length) said?.();
}
let said = null; // takes the message about cards that aren't saved away
const unsent = () => [...state.drafts].filter(([, d]) => d.card.failed).map(([id]) => id);
/** Send the cards the server doesn't have once more: all of them, as what kept one from it kept the others. */
export const sendAgain = () => Promise.all(unsent().map(send));
export function discard(id) {
  state.drafts.delete(id);
  remove([id]);
  render();
  if (!unsent().length) said?.();
}

let opening = 0; // the last note asked for is the one that opens
let asked = ''; // the note that was to be opened, and what wasn't saved then
/** Open a note, once all that was changed here is saved: leaving the page would drop what is still on its way. */
export async function openNote(id) {
  const mine = ++opening;
  const before = failures;
  sendAgain();
  // (A message about what couldn't be saved stays.)
  const slow = setTimeout(() => failures === before && snack(t('Saving…'), { keep: true }), 300);
  const all = await saved();
  clearTimeout(slow);
  if (mine !== opening) return;
  hideSnack(true);
  if (failures !== before) return; // something was just taken back, and the message says so
  const left = [...[...state.drafts.values()].map((d) => d.card), ...(all ? [] : [...state.cards.values()].filter((c) => c.saving && !c.temp))];
  const ask = [id, ...left.map((c) => c.id)].join();
  if (!left.length || asked === ask) return ui.openNote(id); // (asked twice, it opens)
  asked = ask;
  said = snack(t('“{title}” isn’t saved yet.', { title: titleOf(left[0]) }), { action: t('Open the note anyway'), onAction: () => ui.openNote(id) });
}

/** Notes to offer while a new card is typed: ones that match and aren't on the board. */
export async function findNotes(query) {
  const { notes: found } = await notes.list({ query, limit: 10 });
  return found.filter((n) => !n.locked && !state.cards.has(n.id)).slice(0, 3);
}
export function addNote(column, note) {
  state.cards.set(note.id, note);
  if (state.adding) state.adding.last = note.id;
  return moveCards([note.id], column);
}

// ---- Columns ---------------------------------------------------------------------------------------------------------

/**
 * Change the board shown: shown at once, then saved in the boards as they are on the server now. then: what else to do on
 * the server, with back(board) to take the board's change back when that fails; revert: what else to take back here.
 */
async function changeBoard(edit, { then, back, revert, landed } = {}) {
  const { id } = state.board;
  const was = state.boards;
  const swap = (fn) => (boards) => boards.map((b) => (b.id === id ? fn(b) : b));
  const show = (boards) => {
    state.boards = boards;
    if (state.board.id !== id) return;
    state.board = boards.find((b) => b.id === id) || state.board;
    state.lists = arrange(state.board, [...state.cards.values()], state.lists);
  };
  touched();
  show(swap(edit)(state.boards));
  render({ landed });
  try {
    await enqueue(async () => {
      const boards = await changeBoards(swap(edit));
      try {
        await then?.();
      } catch (e) {
        await changeBoards(swap(back)).catch(() => {});
        throw e;
      }
      show(boards);
    });
    render();
    return true;
  } catch (e) {
    failures++;
    revert?.();
    show(was);
    render();
    snack(problem(e, t("Couldn't save that. Try again.")));
    refresh();
    return false;
  }
}
const editColumn = (column, fields) => (b) => ({ ...b, columns: b.columns.map((c) => (c.id === column.id ? Object.fromEntries(Object.entries({ ...c, ...fields }).filter(([, v]) => v != null && v !== false)) : c)) });

export const setColumn = (column, fields) => changeBoard(editColumn(column, fields));

/** How many notes have a label already (or one under it), archived ones too: a rename to it mixes them for good. */
export const countLabel = (label) => notes.list({ label, nested: true, archived: null, limit: 1 }).then((r) => r.total);

/** Renaming a column renames its label on every note, archived ones too. */
export function renameColumn(column, name) {
  return renameLabel(labelOf(state.board, column), labelOf(state.board, { name }), editColumn(column, { name }), editColumn(column, { name: column.name }));
}
async function renameLabel(from, to, edit, back) {
  if (from === to) return true;
  hideSnack(); // (An Undo from before would bring the old label back.)
  relabel(from, to);
  const ok = await changeBoard(edit, { then: () => labels.rename(from, to), back, revert: () => relabel(to, from) });
  if (ok) refresh(); // notes that had the new label already are cards now, too
  return ok;
}
function relabel(from, to) {
  const lo = from.toLowerCase();
  for (const c of state.cards.values()) {
    if (c.tags?.some((x) => x.toLowerCase() === lo || x.toLowerCase().startsWith(`${lo}/`))) {
      patch(c.id, { tags: c.tags.map((x) => (x.toLowerCase() === lo ? to : x.toLowerCase().startsWith(`${lo}/`) ? to + x.slice(from.length) : x)) });
    }
  }
  for (const d of state.drafts.values()) d.card = state.cards.get(d.card.id) || d.card;
}

export const roomForColumn = () => state.board.columns.length < MAX_COLUMNS;
export const addColumn = (name) => changeBoard((b) => (b.columns.length >= MAX_COLUMNS ? b : { ...b, columns: [...b.columns, { id: newId(), name: cleanName(name) }] })).then((ok) => ok && refresh());

export const moveColumn = (column, at, options) =>
  changeBoard((b) => {
    const rest = b.columns.filter((c) => c.id !== column.id);
    const me = b.columns.find((c) => c.id === column.id);
    return me ? { ...b, columns: [...rest.slice(0, at), me, ...rest.slice(at)] } : b;
  }, options);

/** Remove a column. Its cards go to another one, or off the board. */
export async function deleteColumn(column, target) {
  // New cards the server doesn't have yet come along once it does.
  const draft = () => state.lists[column.id]?.find((id) => state.drafts.has(id));
  if (draft()) {
    sendAgain();
    await saved();
    if (draft()) return snack(t('“{title}” isn’t saved yet.', { title: titleOf(state.cards.get(draft())) }));
  }
  if (!state.lists[column.id]) return; // another board shows by now
  const ids = state.lists[column.id].filter((id) => canEdit(state.cards.get(id)));
  const was = places(ids);
  const off = () => organise(ids, moveLabels(state.board, was.map((p) => p.card), null), { local: () => remove(ids), revert: () => putBack(was) });
  if (ids.length && !(await (target ? moveCards(ids, target) : off()))) return;
  await changeBoard((b) => ({ ...b, columns: b.columns.filter((c) => c.id !== column.id) }));
}

export function sortColumn(column, by) {
  const was = state.lists[column.id];
  const put = (ids) => {
    if (!state.lists[column.id]) return;
    state.lists[column.id] = ids;
    render();
    keepOrder();
  };
  // (Cards that came since stay, below.)
  const undo = () => {
    const now = state.lists[column.id] || [];
    put([...was.filter((id) => now.includes(id)), ...now.filter((id) => !was.includes(id))]);
  };
  put(sorted(was, state.cards, by, compareText));
  snack(t('Sorted “{column}”', { column: column.name }), { action: t('Undo'), onAction: undo });
}

export function fold(column, on) {
  const now = state.view.folded[state.board.id] || [];
  keepView({ folded: { ...state.view.folded, [state.board.id]: on ? [...now, column.id] : now.filter((id) => id !== column.id) } });
  render();
}

// ---- Boards ----------------------------------------------------------------------------------------------------------

export const roomForBoard = () => state.boards.length < MAX_BOARDS;
export const addBoard = (name, columns) => bring(makeBoard(name, columns)).then(() => tidy(state.boards)).catch(() => {});
async function bring(board) {
  try {
    state.boards = await enqueue(() => changeBoards((all) => [...all, board]));
    openBoard(state.boards.find((b) => b.id === board.id));
  } catch (e) {
    snack(problem(e, t("Couldn't make the board. Try again.")));
  }
}
export function renameBoard(name) {
  const from = state.board.name;
  return renameLabel(from, name, (b) => ({ ...b, name }), (b) => ({ ...b, name: from }));
}
/** The board goes; its notes stay as they are, with their labels. */
export async function deleteBoard() {
  const gone = state.board;
  try {
    state.boards = await enqueue(() => changeBoards((all) => (all.length > 1 ? all.filter((b) => b.id !== gone.id) : null)));
  } catch (e) {
    snack(problem(e, t("Couldn't delete the board. Try again.")));
    return;
  }
  openBoard(state.boards[0]);
  snack(t('Deleted the board “{name}”. Its notes are still there.', { name: gone.name }), {
    action: t('Undo'),
    onAction: () => bring(gone),
  });
}
