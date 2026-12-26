// What can be done with a card, a column and a board: the menus and the dialogs they open.
import * as act from './actions.js';
import { cleanName, COLORS, labelOf } from './board.js';
import { canWrite, toggleList } from './cards.js';
import { startAdding } from './columns.js';
import { h } from './dom.js';
import { t, timeText, titleOf, tn } from './i18n.js';
import { canEdit, isFolded, openBoard, problem, render, state } from './state.js';
import { askName, choices, confirm, dialog, field, openMenu, snack } from './ui.js';

const COLOR_NAMES = () => ({ red: t('Red'), orange: t('Orange'), amber: t('Amber'), green: t('Green'), teal: t('Teal'), blue: t('Blue'), purple: t('Purple'), pink: t('Pink'), grey: t('Grey') });
const NOTE_COLORS = ['red', 'amber', 'green', 'teal', 'blue', 'purple', 'grey']; // the ones the app has for notes
const swatches = (colors, now, onPick) => {
  const names = COLOR_NAMES();
  return { label: t('Colour'), onPick: (s) => onPick(s.color), swatches: [null, ...colors].map((c) => ({ color: c, label: c ? names[c] : t('No colour'), checked: (now || null) === c })) };
};

// ---- A card ----------------------------------------------------------------------------------------------------------

export function cardMenu(id, anchor, point) {
  const card = state.cards.get(id);
  if (!card || card.temp) return;
  const { board, boards } = state;
  const at = board.columns.find((c) => state.lists[c.id].includes(id));
  const open = { label: t('Open note'), icon: 'open', onPick: () => act.openNote(id) };
  if (!canEdit(card)) {
    openMenu(anchor, [open, { heading: t('Unlock the note in the app to move or change it.') }], { label: titleOf(card), point });
    return;
  }
  const others = boards.filter((b) => b.id !== board.id && b.columns.length);
  const columnsOf = (b) => b.columns.map((c) => ({ label: c.name, dot: c.color || null, onPick: () => act.toBoard(id, b, c) }));
  openMenu(
    anchor,
    [
      open,
      canWrite(card) && { label: t('Rename'), icon: 'rename', onPick: () => ((state.renaming = id), render()) },
      board.columns.length > 1 && {
        label: t('Move to'),
        icon: 'move',
        menu: board.columns.map((c) => ({ label: c.name, dot: c.color || null, checked: c === at, onPick: () => c !== at && act.moveCards([id], c, null, { undoable: true }) })),
      },
      others.length && { label: t('Move to another board'), icon: 'board', menu: others.length === 1 ? [{ heading: others[0].name }, ...columnsOf(others[0])] : others.map((b) => ({ label: b.name, menu: columnsOf(b) })) },
      state.reminders && { label: card.reminder_at ? t('Change the date') : t('Set a date'), icon: 'date', onPick: () => dateDialog(id) },
      canWrite(card) && { label: card.tasks ? (state.open.has(id) ? t('Hide the checklist') : t('Show the checklist')) : t('Add a checklist'), icon: 'list', onPick: () => toggleList(id, !(card.tasks && state.open.has(id)), !card.tasks) },
      swatches(NOTE_COLORS, card.color, (color) => act.setColor(id, color)),
      { divider: true },
      { label: t('Archive'), icon: 'archive', onPick: () => act.archive([id]) },
      { label: t('Take off the board'), icon: 'off', hint: t('Keeps the note'), onPick: () => act.takeOff([id]) },
    ],
    { label: titleOf(card), point },
  );
}

const pad = (n) => String(n).padStart(2, '0');
const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** Days from today at an hour. */
function on(days, hour) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

/** A card's date is the note's reminder, so the app tells the person when it is time. */
export async function dateDialog(id) {
  const { reminder_at: now } = state.cards.get(id);
  const f = field({ label: t('Date and time'), type: 'datetime-local', value: local(now ? new Date(now) : on(1, 9)), 'data-focus': true, check: (v) => (Number.isNaN(new Date(v).getTime()) || !v ? ' ' : '') });
  const soon = [
    new Date().getHours() < 17 && [t('This evening'), on(0, 18)],
    [t('Tomorrow morning'), on(1, 9)],
    [t('Next Monday'), on((8 - new Date().getDay()) % 7 || 7, 9)],
  ].filter(Boolean);
  const quick = h(
    'div',
    { class: 'quick' },
    soon.map(([label, d]) => h('button', { type: 'button', onclick: () => ((f.input.value = local(d)), f.show()) }, label, h('small', {}, timeText(d)))),
  );
  const picked = await dialog({
    title: t('Date'),
    body: [quick, f.el, h('p', { class: 'note' }, t('Notes reminds you then.'))],
    actions: [now && { label: t('Remove'), value: 'none', danger: true, start: true }, { label: t('Cancel'), value: null }, { label: t('Save'), primary: true, value: () => f.read() }].filter(Boolean),
  });
  if (!picked || !state.cards.has(id)) return;
  if (picked === 'none') act.setDate(id, null);
  else act.setDate(id, new Date(picked).toISOString());
}

// ---- A column --------------------------------------------------------------------------------------------------------

export function columnMenu(id, anchor, point) {
  const { board } = state;
  const column = board.columns.find((c) => c.id === id);
  const i = board.columns.indexOf(column);
  const ids = state.lists[id] || [];
  const movable = ids.filter((x) => canEdit(state.cards.get(x)));
  openMenu(
    anchor,
    [
      { label: t('Add a card'), icon: 'add', onPick: () => startAdding(column) },
      { label: t('Rename'), icon: 'rename', onPick: () => renameColumn(column) },
      { label: t('Sort'), icon: 'sort', disabled: ids.length < 2, menu: [['date', t('By date')], ['title', t('By title')], ['new', t('Newest first')]].map(([by, label]) => ({ label, onPick: () => act.sortColumn(column, by) })) },
      { label: column.limit ? t('Limit: {n}', { n: column.limit }) : t('Set a limit'), icon: 'limit', onPick: () => limitDialog(column) },
      { label: t('Finished cards'), icon: 'done', checked: !!column.done, onPick: () => act.setColumn(column, { done: !column.done }) },
      swatches(COLORS, column.color, (color) => act.setColumn(column, { color })),
      { divider: true },
      i > 0 && { label: t('Move left'), icon: 'back', onPick: () => act.moveColumn(column, i - 1) },
      i < board.columns.length - 1 && { label: t('Move right'), icon: 'forward', onPick: () => act.moveColumn(column, i + 1) },
      !isFolded(column) && { label: t('Fold'), icon: 'fold', onPick: () => act.fold(column, true) },
      { divider: true },
      { label: t('Archive all cards'), icon: 'archive', disabled: !movable.length, hint: movable.length || null, onPick: () => act.archive(movable) },
      { label: t('Delete the column'), icon: 'delete', danger: true, onPick: () => deleteColumn(column) },
    ],
    { label: column.name, point },
  );
}

const taken = (column) => state.board.columns.filter((c) => c !== column).map((c) => c.name);

/** Renaming to a label that some notes have already puts the two together; that is asked first. */
async function mayRename(from, to) {
  if (from.toLowerCase() === to.toLowerCase()) return from !== to;
  try {
    const n = await act.countLabel(to);
    return !n || (await confirm({ title: t('Use the label “{name}”?', { name: to }), text: tn(n, '{n} note has this label already. It joins the cards here, and that can’t be undone.', '{n} notes have this label already. They join the cards here, and that can’t be undone.'), ok: t('Rename') }));
  } catch (e) {
    snack(problem(e, t("Couldn't save that. Try again.")));
    return false;
  }
}
async function renameColumn(column) {
  const name = await askName({ title: t('Rename the column'), value: column.name, ok: t('Rename'), taken: taken(column), clean: cleanName, hint: t('Its label changes on the notes, too.') });
  if (name && (await mayRename(labelOf(state.board, column), labelOf(state.board, { name })))) act.renameColumn(column, name);
}
export async function newColumn() {
  const name = await askName({ title: t('New column'), ok: t('Add'), taken: taken(), clean: cleanName });
  if (name) act.addColumn(name);
}

async function limitDialog(column) {
  const f = field({ label: t('At most this many cards'), type: 'number', min: 1, max: 999, inputMode: 'numeric', value: column.limit || '', 'data-focus': true, hint: t('The count turns red above it.'), check: (v) => (/^\d{1,3}$/.test(v) && +v > 0 ? '' : ' ') });
  const n = await dialog({
    title: t('Limit for {column}', { column: column.name }),
    body: [f.el],
    actions: [column.limit && { label: t('Remove'), value: 0, danger: true, start: true }, { label: t('Cancel'), value: null }, { label: t('Save'), primary: true, value: () => (f.read() ? Number(f.read()) : undefined) }].filter(Boolean),
  });
  if (n != null) act.setColumn(column, { limit: n || null });
}

async function deleteColumn(column) {
  const others = state.board.columns.filter((c) => c !== column);
  const ids = state.lists[column.id];
  const locked = ids.filter((id) => !canEdit(state.cards.get(id))).length;
  if (!ids.length) {
    if (await confirm({ title: t('Delete “{name}”?', { name: column.name }), text: t('It has no cards.'), ok: t('Delete'), danger: true })) act.deleteColumn(column);
    return;
  }
  const near = others[state.board.columns.indexOf(column) - 1] || others[0];
  const pick = choices(t('What happens to its cards'), [...others.map((c) => ({ value: c.id, label: t('Move them to {column}', { column: c.name }) })), { value: '', label: t('Take them off the board'), hint: t('The notes stay in Notes') }], near?.id || '');
  const to = await dialog({
    title: t('Delete “{name}”?', { name: column.name }),
    body: [h('p', {}, tn(ids.length, 'It has {n} card.', 'It has {n} cards.')), pick.el, locked > 0 && h('p', { class: 'note' }, tn(locked, '{n} locked note keeps its label.', '{n} locked notes keep their label.'))].filter(Boolean),
    actions: [{ label: t('Cancel'), value: null }, { label: t('Delete'), primary: true, danger: true, value: () => pick.read() }],
  });
  if (to != null) act.deleteColumn(column, others.find((c) => c.id === to));
}

// ---- Boards ----------------------------------------------------------------------------------------------------------

export function boardMenu(anchor) {
  const { boards, board } = state;
  openMenu(
    anchor,
    [
      ...boards.map((b) => ({ label: b.name, checked: b.id === board.id, onPick: () => openBoard(b) })),
      { divider: true },
      { label: t('New board'), icon: 'add', disabled: !act.roomForBoard(), onPick: newBoard },
      { label: t('Rename this board'), icon: 'rename', onPick: renameBoard },
      { label: t('Delete this board'), icon: 'delete', danger: true, disabled: boards.length < 2, onPick: deleteBoard },
    ],
    { label: t('Boards') },
  );
}

const names = (but) => state.boards.filter((b) => b !== but).map((b) => b.name);
async function newBoard() {
  const sets = {
    simple: [t('To do'), t('Doing'), t('Done')],
    review: [t('Backlog'), t('To do'), t('Doing'), t('Review'), t('Done')],
    week: [t('Monday'), t('Tuesday'), t('Wednesday'), t('Thursday'), t('Friday'), t('Done')],
    ideas: [t('Ideas'), t('Someday'), t('Next'), t('Done')],
    empty: [],
  };
  const titles = { simple: t('Simple'), review: t('With review'), week: t('A week'), ideas: t('Ideas'), empty: t('No columns yet') };
  const pick = choices(t('Columns'), Object.entries(sets).map(([k, list]) => ({ value: k, label: titles[k], hint: list.join(' · ') })), 'simple');
  let ready = () => {};
  const f = field({
    label: t('Name'),
    maxLength: 30,
    'data-focus': true,
    hint: t('Its cards get this as their label.'),
    check: (v) => (!cleanName(v) ? ' ' : names().some((x) => x.toLowerCase() === cleanName(v).toLowerCase()) ? t('There is one with this name already') : ''),
    onInput: (fine) => ready(fine),
  });
  const name = await dialog({
    title: t('New board'),
    body: [f.el, h('p', { class: 'name' }, t('Columns')), pick.el],
    actions: [{ label: t('Cancel'), value: null }, { label: t('Create'), primary: true, value: () => f.read() }],
    ready: (fn) => ((ready = fn), fn(false)),
  });
  if (name) act.addBoard(cleanName(name), sets[pick.read()]);
}
async function renameBoard() {
  const name = await askName({ title: t('Rename the board'), value: state.board.name, ok: t('Rename'), taken: names(state.board), clean: cleanName, hint: t('Its label changes on the notes, too.') });
  if (name && (await mayRename(state.board.name, name))) act.renameBoard(name);
}
async function deleteBoard() {
  const { name } = state.board;
  if (await confirm({ title: t('Delete “{name}”?', { name }), text: t('The board and its columns go. Its notes stay in Notes, with their labels.'), ok: t('Delete'), danger: true })) act.deleteBoard();
}
