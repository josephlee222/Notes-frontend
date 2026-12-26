// Everything that changes boards, columns and cards: shown at once, saved after, undone when saving fails, and offered to
// be undone where a slip would be a nuisance.
import { arrange, cleanName, columnOf, insertAt, labelOf, makeBoard, MAX_BOARDS, MAX_COLUMNS, moveLabels, newId, sorted, withLabels } from './board.js';
import { append, tick } from './checklist.js';
import { compareText, momentText, t, titleOf, tn } from './i18n.js';
import { labels, notes } from './notes-sdk.js';
import { canEdit, enqueue, isShown, keepOrder, keepView, openBoard, problem, refresh, render, state, touched } from './state.js';
import { changeBoards, tidy } from './store.js';
import { snack } from './ui.js';

// ---- Cards -----------------------------------------------------------------------------------------------------------

/** Where cards are now, to put them back: [{ id, card, column, at }] */
const places = (ids) => Object.entries(state.lists).flatMap(([column, list]) => list.flatMap((id, at) => (ids.includes(id) ? [{ id, card: state.cards.get(id), column, at }] : [])));
const takeOut = (ids) => {
  for (const c of Object.keys(state.lists)) state.lists[c] = state.lists[c].filter((id) => !ids.includes(id));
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
/** A change to a card is saved (or not). What the server says of it counts once nothing newer is on its way. */
function done(ids, notes = []) {
  const byId = new Map(notes.map((n) => [n.id, n]));
  for (const id of ids) {
    const saving = Math.max(0, (state.cards.get(id)?.saving || 0) - 1);
    const n = byId.get(id);
    patch(id, { ...(n && (saving ? { updated_at: n.updated_at } : n)), saving });
  }
}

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
    });
    done(ids, saved);
    render();
    if (lost) {
      snack(t('Some cards changed somewhere else. The board is up to date now.'));
      refresh();
    }
    return !lost;
  } catch (e) {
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
  const was = places(ids);
  const added = ids.filter((id) => !was.some((p) => p.id === id)); // from off the board
  const cards = ids.map((id) => state.cards.get(id));
  const place = () => {
    takeOut(ids);
    ids.forEach((id, i) => (state.lists[column.id] = insertAt(state.lists[column.id], id, at == null ? Infinity : at + i, isShown)));
  };
  // Only its place in the column?
  if (!added.length && cards.every((c) => state.board.columns[columnOf(state.board, c.tags)]?.id === column.id)) {
    place();
    render({ landed });
    keepOrder();
    return Promise.resolve(true);
  }
  const fields = moveLabels(state.board, cards, column);
  const back = () => {
    organise(ids, reverse(cards, fields), { local: () => putBack(was) });
    keepOrder();
  };
  const moved = organise(ids, fields, {
    local: () => {
      place();
      for (const c of cards) patch(c.id, { tags: withLabels(c.tags, fields) });
    },
    revert: () => (putBack(was), remove(added)),
    landed,
    text: undoable && (ids.length === 1 ? t('Moved to {column}', { column: column.name }) : tn(ids.length, 'Moved {n} card to {column}', 'Moved {n} cards to {column}', { column: column.name })),
    undo: undoable && back,
    failed: t("Couldn't move the card. Try again."),
  });
  keepOrder();
  return moved;
}
/** The label change that takes one back. (All of the cards come from one column.) */
const reverse = (cards, { add_labels, remove_labels }) => ({ add_labels: [...new Set(cards.flatMap((c) => c.tags.filter((x) => remove_labels.includes(x))))], remove_labels: add_labels });

/** Take cards off this board: into the archive, out of their column, or to another board. */
function leave(ids, fields, undoFields, text) {
  const was = places(ids);
  const back = () => {
    organise(ids, undoFields, { local: () => putBack(was), revert: () => remove(ids) });
    keepOrder();
  };
  const left = organise(ids, fields, { local: () => remove(ids), revert: () => putBack(was), text, undo: text && back });
  keepOrder();
  return left;
}
const oneOrMany = (ids, one, some) => (ids.length === 1 ? one(titleOf(state.cards.get(ids[0]))) : some(ids.length));
export const archive = (ids) =>
  leave(ids, { archived: true }, { archived: false }, oneOrMany(ids, (title) => t('Archived “{title}”', { title }), (n) => tn(n, 'Archived {n} card', 'Archived {n} cards')));
export function takeOff(ids) {
  const cards = ids.map((id) => state.cards.get(id));
  const fields = moveLabels(state.board, cards, null);
  return leave(ids, fields, reverse(cards, fields), oneOrMany(ids, (title) => t('Took “{title}” off the board', { title }), (n) => tn(n, 'Took {n} card off the board', 'Took {n} cards off the board')));
}
export function toBoard(id, board, column) {
  const card = state.cards.get(id);
  const off = moveLabels(state.board, [card], null);
  const on = moveLabels(board, [card], column);
  const fields = { add_labels: on.add_labels, remove_labels: [...off.remove_labels, ...on.remove_labels] };
  return leave([id], fields, reverse([card], fields), t('Moved to {column} on {board}', { column: column.name, board: board.name }));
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
    const n = await enqueue(save);
    done([id], [n]);
    render();
    return n;
  } catch (e) {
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

const known = (n) => ({ content: n.content, base: { content: n.content, updated_at: n.updated_at } });
/** Fetch the text of a card whose checklist is open. */
export async function readText(id) {
  const n = await notes.get(id);
  if (state.cards.get(id)?.saving) return;
  patch(id, known(n));
  render();
}
/** Change the text of a card. `content` is what it says here, `base` what the server had last: the change is made on
 *  that, so it never takes back what someone else wrote meanwhile. */
function changeText(id, edit, tasks) {
  const next = edit(state.cards.get(id).content);
  if (next == null) return readText(id);
  return write(
    id,
    () => patch(id, { content: next, tasks }),
    () => patch(id, { content: state.cards.get(id)?.base.content }),
    async () => {
      const { base } = state.cards.get(id) || {};
      if (!base) throw new Error('gone');
      const n = await notes.change({ id, ...base }, (now) => {
        const content = edit(now.content);
        return content == null || content === now.content ? null : { content };
      });
      patch(id, { base: known(n).base });
      return n;
    },
    t("Couldn't change the checklist. Try again."),
  );
}
export function tickItem(id, item, on) {
  const { tasks } = state.cards.get(id);
  return changeText(id, (content) => tick(content, item, on), { total: tasks?.total || 1, done: (tasks?.done || 0) + (on ? 1 : -1) });
}
export function addItem(id, text) {
  const { tasks } = state.cards.get(id);
  return changeText(id, (content) => append(content, text), { done: tasks?.done || 0, total: (tasks?.total || 0) + 1 });
}

/** A new note as a card at the end of a column: the first line is its title. */
export async function addCard(column, text) {
  const [title, ...rest] = text.trim().split('\n');
  const content = rest.join('\n').trim();
  const id = `new-${newId()}`;
  const tags = [labelOf(state.board, column)];
  touched();
  state.cards.set(id, { id, title: title.trim(), excerpt: content.replace(/\s+/g, ' ').slice(0, 200), tags, temp: true, saving: 1, permission: 'owner' });
  state.lists[column.id] = [...state.lists[column.id], id];
  if (state.adding) state.adding.last = id;
  render();
  try {
    const n = await enqueue(() => notes.create({ title: title.trim(), content, tags }));
    // The same place on screen, under its real name.
    state.cards.set(n.id, { excerpt: state.cards.get(id)?.excerpt || '', ...n, was: id });
    state.cards.delete(id);
    for (const c of Object.keys(state.lists)) state.lists[c] = state.lists[c].map((x) => (x === id ? n.id : x));
    if (state.adding?.last === id) state.adding.last = n.id;
    render();
    keepOrder();
  } catch (e) {
    state.cards.delete(id);
    takeOut([id]);
    render();
    snack(problem(e, t("Couldn't add the card. Try again.")), { action: t('Try again'), onAction: () => addCard(column, text) });
  }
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

/** Change the board shown: shown at once, then saved in the boards as they are on the server now. */
async function changeBoard(edit, { before, landed } = {}) {
  const id = state.board.id;
  const was = { boards: state.boards, board: state.board, lists: state.lists };
  const swap = (boards) => boards.map((b) => (b.id === id ? edit(b) : b));
  touched();
  state.boards = swap(state.boards);
  state.board = state.boards.find((b) => b.id === id);
  state.lists = arrange(state.board, [...state.cards.values()], state.lists);
  render({ landed });
  try {
    await enqueue(async () => {
      await before?.();
      const boards = await changeBoards(swap);
      state.boards = boards;
      if (state.board.id === id) state.board = boards.find((b) => b.id === id) || state.board;
    });
    render();
    return true;
  } catch (e) {
    if (state.board.id === id) Object.assign(state, was);
    render();
    snack(problem(e, t("Couldn't save that. Try again.")));
    return false;
  }
}
const editColumn = (column, fields) => (b) => ({ ...b, columns: b.columns.map((c) => (c.id === column.id ? Object.fromEntries(Object.entries({ ...c, ...fields }).filter(([, v]) => v != null && v !== false)) : c)) });

export const setColumn = (column, fields) => changeBoard(editColumn(column, fields));

/** Renaming a column renames its label on every note, archived ones too. */
export function renameColumn(column, name) {
  const from = labelOf(state.board, column);
  const to = labelOf(state.board, { name });
  if (from === to) return Promise.resolve(true);
  return renameLabel(from, to, editColumn(column, { name }));
}
async function renameLabel(from, to, edit) {
  relabel(from, to);
  let renamed = false;
  const ok = await changeBoard(edit, {
    before: async () => {
      await labels.rename(from, to);
      renamed = true;
    },
  });
  if (!ok) {
    relabel(to, from);
    if (renamed) await enqueue(() => labels.rename(to, from)).catch(() => {});
  }
  refresh(); // (notes that had the new label already are cards now, too)
  return ok;
}
function relabel(from, to) {
  const lo = from.toLowerCase();
  for (const c of state.cards.values()) {
    if (c.tags?.some((x) => x.toLowerCase() === lo || x.toLowerCase().startsWith(`${lo}/`))) {
      patch(c.id, { tags: c.tags.map((x) => (x.toLowerCase() === lo ? to : x.toLowerCase().startsWith(`${lo}/`) ? to + x.slice(from.length) : x)) });
    }
  }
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
  put(sorted(was, state.cards, by, compareText));
  snack(t('Sorted “{column}”', { column: column.name }), { action: t('Undo'), onAction: () => put(state.lists[column.id] && was.filter((id) => state.lists[column.id].includes(id))) });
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
  if (from === name) return Promise.resolve(true);
  return renameLabel(from, name, (b) => ({ ...b, name }));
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
