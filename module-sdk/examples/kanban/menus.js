// What can be done with a card, a column and a board: the menus and the dialogs they open.
import { ask, choices, confirm, dayOf, dialog, el, field, icon, openMenu, snack, t, timeText, titleOf, tn } from 'notes-kit';
import ADD from 'notes-kit/icons/Add';
import ARCHIVE from 'notes-kit/icons/ArchiveOutlined';
import LEFT from 'notes-kit/icons/ArrowBack';
import RIGHT from 'notes-kit/icons/ArrowForward';
import CHECK from 'notes-kit/icons/Check';
import LIST from 'notes-kit/icons/ChecklistRounded';
import DELETE from 'notes-kit/icons/DeleteOutlined';
import RENAME from 'notes-kit/icons/DriveFileRenameOutlineOutlined';
import MOVE from 'notes-kit/icons/DriveFileMoveOutlined';
import DATE from 'notes-kit/icons/EventOutlined';
import OPEN from 'notes-kit/icons/OpenInNew';
import OFF from 'notes-kit/icons/RemoveCircleOutlineOutlined';
import SORT from 'notes-kit/icons/Sort';
import LIMIT from 'notes-kit/icons/SpeedOutlined';
import DONE from 'notes-kit/icons/TaskAlt';
import BOARD from 'notes-kit/icons/ViewKanbanOutlined';
import * as act from './actions.js';
import { cleanName, COLORS, labelOf, MAX_NAME } from './board.js';
import { canWrite, toggleList } from './cards.js';
import { startAdding } from './columns.js';
import { canEdit, isFolded, openBoard, render, state } from './state.js';
import { problem } from './store.js';

const FOLD = 'M17.59 18 19 16.59 14.42 12 19 7.41 17.59 6l-6 6zM11 18l1.41-1.41L7.83 12l4.58-4.59L11 6l-6 6z';
const NOTE_COLORS = ['red', 'amber', 'green', 'teal', 'blue', 'purple', 'grey']; // the ones the app has for notes

const dot = (color) => el('span', { class: 'dot', 'data-color': color || 'none' });
/** A row of colours in a menu, to pick one or none. */
const swatches = (colors, now, onPick) => ({
  custom(pick) {
    const names = { red: t('Red'), orange: t('Orange'), amber: t('Amber'), green: t('Green'), teal: t('Teal'), blue: t('Blue'), purple: t('Purple'), pink: t('Pink'), grey: t('Grey') };
    const all = [null, ...colors].map((color) => {
      const checked = color === (colors.includes(now) ? now : null);
      const label = names[color] || t('No colour');
      return el('button', { type: 'button', class: 'swatch', role: 'menuitemradio', 'aria-checked': String(checked), 'aria-label': label, title: label, 'data-color': color || 'none', onclick: () => pick(() => onPick(color)) }, checked && icon(CHECK));
    });
    const onkeydown = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      e.stopPropagation();
      all[all.indexOf(e.target) + step]?.focus();
    };
    return el('div', { class: 'swatches', role: 'group', 'aria-label': t('Colour'), onkeydown }, all);
  },
});

// ---- A card ----------------------------------------------------------------------------------------------------------

export function cardMenu(id, anchor, point) {
  const card = state.cards.get(id);
  if (!card || card.temp) return;
  const { board, boards } = state;
  const at = board.columns.find((c) => state.lists[c.id].includes(id));
  const open = { label: t('Open note'), icon: OPEN, onPick: () => act.openNote(id) };
  if (!canEdit(card)) {
    openMenu(anchor, [open, { heading: t('Remove the lock to move or edit this note.') }], { label: titleOf(card), point });
    return;
  }
  const others = boards.filter((b) => b.id !== board.id && b.columns.length);
  const columnsOf = (b) => b.columns.map((c) => ({ label: c.name, icon: dot(c.color), onPick: () => act.toBoard(id, b, c) }));
  openMenu(
    anchor,
    [
      open,
      canWrite(card) && { label: t('Rename'), icon: RENAME, onPick: () => ((state.renaming = id), render()) },
      board.columns.length > 1 && {
        label: t('Move to'),
        icon: MOVE,
        menu: board.columns.map((c) => ({ label: c.name, icon: dot(c.color), checked: c === at, onPick: () => c !== at && act.moveCards([id], c, null, { undoable: true }) })),
      },
      others.length && { label: t('Move to another board'), icon: BOARD, menu: others.length === 1 ? [{ heading: others[0].name }, ...columnsOf(others[0])] : others.map((b) => ({ label: b.name, menu: columnsOf(b) })) },
      state.reminders && { label: card.reminder_at ? t('Change reminder') : t('Set reminder'), icon: DATE, onPick: () => dateDialog(id) },
      canWrite(card) && { label: card.tasks ? (state.open.has(id) ? t('Hide checklist') : t('Show checklist')) : t('Add checklist'), icon: LIST, onPick: () => toggleList(id, !(card.tasks && state.open.has(id)), !card.tasks) },
      swatches(NOTE_COLORS, card.color, (color) => act.setColor(id, color)),
      { divider: true },
      { label: t('Archive'), icon: ARCHIVE, onPick: () => act.archive([id]) },
      { label: t('Remove from board'), icon: OFF, hint: t('Keeps the note'), onPick: () => act.takeOff([id]) },
    ],
    { label: titleOf(card), point, still: () => state.cards.has(id) },
  );
}

/** A moment as a field for date and time has it. */
const local = (d) => `${dayOf(d)}T${d.toTimeString().slice(0, 5)}`;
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
  const f = field({ label: t('Date and time'), type: 'datetime-local', value: local(now ? new Date(now) : on(1, 9)), 'data-focus': true, check: (v) => (Number.isNaN(new Date(v).getTime()) ? ' ' : '') });
  const soon = [
    new Date().getHours() < 17 && [t('This evening'), on(0, 18)],
    [t('Tomorrow morning'), on(1, 9)],
    [t('Next Monday'), on((8 - new Date().getDay()) % 7 || 7, 9)],
  ].filter(Boolean);
  const quick = soon.map(([label, d]) => el('button', { type: 'button', class: 'button', onclick: () => ((f.input.value = local(d)), f.show()) }, label, el('small', null, timeText(d))));
  const picked = await dialog({
    title: t('Reminder'),
    body: [el('div', { class: 'quick' }, quick), f.el],
    actions: [now && { label: t('Remove'), value: 'none', danger: true, start: true }, { label: t('Cancel'), value: null }, { label: t('Save'), primary: true, value: f.read }].filter(Boolean),
  });
  if (!picked || !state.cards.has(id)) return;
  act.setDate(id, picked === 'none' ? null : new Date(picked).toISOString());
}

// ---- A column --------------------------------------------------------------------------------------------------------

/** A column as it is by now: another device may have changed it while a menu or a dialog was open. */
const columnNow = ({ id }) => state.board.columns.find((c) => c.id === id);

export function columnMenu(id, anchor, point) {
  const { board } = state;
  const column = columnNow({ id });
  const i = board.columns.indexOf(column);
  const ids = state.lists[id] || [];
  const movable = ids.filter((x) => canEdit(state.cards.get(x)));
  openMenu(
    anchor,
    [
      { label: t('Add card'), icon: ADD, onPick: () => startAdding(column) },
      { label: t('Rename'), icon: RENAME, onPick: () => renameColumn(column) },
      { label: t('Sort'), icon: SORT, disabled: ids.length < 2, menu: [['date', t('By date')], ['title', t('By title')], ['new', t('Newest first')]].map(([by, label]) => ({ label, onPick: () => act.sortColumn(column, by) })) },
      { label: column.limit ? t('Limit: {n}', { n: column.limit }) : t('Set limit'), icon: LIMIT, onPick: () => limitDialog(column) },
      { label: t('Done column'), icon: DONE, checked: !!column.done, onPick: () => act.setColumn(column, { done: !column.done }) },
      swatches(COLORS, column.color, (color) => act.setColumn(column, { color })),
      { divider: true },
      i > 0 && { label: t('Move left'), icon: LEFT, onPick: () => act.moveColumn(column, i - 1) },
      i < board.columns.length - 1 && { label: t('Move right'), icon: RIGHT, onPick: () => act.moveColumn(column, i + 1) },
      !isFolded(column) && { label: t('Collapse'), icon: FOLD, onPick: () => act.fold(column, true) },
      { divider: true },
      { label: t('Archive all cards'), icon: ARCHIVE, disabled: !movable.length, hint: movable.length || null, onPick: () => act.archive(movable.filter((x) => state.cards.has(x))) },
      { label: t('Delete column'), icon: DELETE, danger: true, onPick: () => deleteColumn(column) },
    ],
    { label: column.name, point, still: () => !!columnNow(column) },
  );
}

/** Ask for the name of a column or a board. value: the one it has; those of the others in `all` are taken. */
const askName = (all, { value, ...more }) => ask({ value, taken: all.map((x) => x.name).filter((name) => name !== value), clean: cleanName, maxLength: MAX_NAME, ...more });

/** Renaming to a label that some notes have already puts the two together; that is asked first. */
async function mayRename(from, to) {
  if (from.toLowerCase() === to.toLowerCase()) return from !== to;
  try {
    const n = await act.countLabel(to);
    return !n || (await confirm({ title: t('Merge with label “{name}”?', { name: to }), text: tn(n, "{n} note with this label will be added here. This can't be undone.", "{n} notes with this label will be added here. This can't be undone."), ok: t('Merge'), danger: true }));
  } catch (e) {
    snack(problem(e, t("Couldn't save. Try again.")));
    return false;
  }
}
async function renameColumn(column) {
  const { board } = state;
  const name = await askName(board.columns, { title: t('Rename column'), value: column.name, ok: t('Rename'), hint: t('Also renames the label on notes') });
  if (name && (await mayRename(labelOf(board, column), labelOf(board, { name }))) && columnNow(column)) act.renameColumn(columnNow(column), name);
}
export async function newColumn() {
  const name = await askName(state.board.columns, { title: t('New column'), ok: t('Add') });
  if (name) act.addColumn(name);
}

async function limitDialog(column) {
  const f = field({ label: t('Maximum cards'), type: 'number', min: 1, max: 999, inputMode: 'numeric', value: column.limit || '', 'data-focus': true, hint: t('Count turns red when exceeded'), check: (v) => (/^\d{1,3}$/.test(v) && +v > 0 ? '' : ' ') });
  const n = await dialog({
    title: t('Limit for {column}', { column: column.name }),
    body: [f.el],
    actions: [column.limit && { label: t('Remove'), value: 0, danger: true, start: true }, { label: t('Cancel'), value: null }, { label: t('Save'), primary: true, value: () => f.read() && Number(f.read()) }].filter(Boolean),
  });
  if (n != null) act.setColumn(column, { limit: n || null });
}

async function deleteColumn(column) {
  const i = state.board.columns.indexOf(columnNow(column)); // (by now it may be another object, and it would be offered for its own cards)
  const others = state.board.columns.filter((_, k) => k !== i);
  const ids = state.lists[column.id];
  const locked = ids.filter((id) => state.cards.get(id).locked).length;
  const title = t('Delete “{name}”?', { name: column.name });
  if (!ids.length) {
    if (await confirm({ title, text: t('The column is empty.'), ok: t('Delete'), danger: true })) act.deleteColumn(column);
    return;
  }
  const off = { value: 'off', label: t('Remove from board'), hint: t('Keeps the notes') };
  const near = others[i - 1] || others[0];
  const pick = choices(t('Cards'), [...others.map((c) => ({ value: c, label: t('Move to {column}', { column: c.name }) })), off], near || 'off');
  const to = await dialog({
    title,
    body: [el('p', null, tn(ids.length, '{n} card in this column', '{n} cards in this column')), pick.el, locked > 0 && el('p', { class: 'note' }, tn(locked, '{n} locked note keeps its label.', '{n} locked notes keep their label.'))],
    actions: [{ label: t('Cancel'), value: null }, { label: t('Delete'), primary: true, danger: true, value: pick.read }],
  });
  if (to === 'off') act.deleteColumn(column);
  else if (to && columnNow(to)) act.deleteColumn(column, columnNow(to));
}

// ---- Boards ----------------------------------------------------------------------------------------------------------

export function boardItems() {
  const { boards, board } = state;
  return [
    ...boards.map((b) => ({ label: b.name, checked: b.id === board.id, onPick: () => openBoard(b) })),
    { divider: true },
    { label: t('New board'), icon: ADD, disabled: !act.roomForBoard(), onPick: newBoard },
    { label: t('Rename board'), icon: RENAME, onPick: renameBoard },
    { label: t('Delete board'), icon: DELETE, danger: true, disabled: boards.length < 2, onPick: deleteBoard },
  ];
}

async function newBoard() {
  const sets = [
    [t('Simple'), t('To do'), t('Doing'), t('Done')],
    [t('With review'), t('Backlog'), t('To do'), t('Doing'), t('Review'), t('Done')],
    [t('Week'), t('Monday'), t('Tuesday'), t('Wednesday'), t('Thursday'), t('Friday'), t('Done')],
    [t('Ideas'), t('Ideas'), t('Someday'), t('Next'), t('Done')],
    [t('None')],
  ].map(([label, ...columns]) => ({ label, hint: columns.join(' · '), value: columns }));
  const pick = choices(t('Columns'), sets, sets[0].value);
  const name = await askName(state.boards, { title: t('New board'), ok: t('Create'), hint: t('Added to its cards as a label'), more: [el('p', { class: 'name' }, t('Columns')), pick.el] });
  if (name) act.addBoard(name, pick.read());
}
async function renameBoard() {
  const { board } = state;
  const name = await askName(state.boards, { title: t('Rename board'), value: board.name, ok: t('Rename'), hint: t('Also renames the label on notes') });
  if (name && (await mayRename(board.name, name)) && state.board.id === board.id) act.renameBoard(name);
}
async function deleteBoard() {
  const { board } = state;
  if (await confirm({ title: t('Delete “{name}”?', { name: board.name }), text: t('The board and its columns will be deleted. Notes and their labels are kept.'), ok: t('Delete'), danger: true })) act.deleteBoard(board);
}
