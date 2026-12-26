// The side panel: which column the open note is in, and what else is there. Picking a column moves the note.
import { columnOf, moveLabels, withLabels } from './board.js';
import { animate, h, icon } from './dom.js';
import { speak, t, titleOf } from './i18n.js';
import { boardPills, columnButtons, placeOf } from './note.js';
import { connect, notes, onContext, ui } from './notes-sdk.js';
import { readBoards, readColumn, readView } from './store.js';

const where = document.getElementById('where');
const more = document.getElementById('more');
let boards = [];
let board = null; // the one shown; the note may be on another, or on none
let note = null; // the note as last read
let id = null;
let saving = false;
let kept = null; // the button that had the focus before a move: buttons are off while it is saved
let others = ''; // what is drawn below, so a refresh with the same cards doesn't blink

const skeletons = (n) => Array.from({ length: n }, () => h('div', { class: 'skeleton' }));

function draw() {
  const at = board.columns[columnOf(board, note.tags)];
  const focus = document.activeElement?.dataset;
  const key = focus?.column ? `[data-column="${focus.column}"]` : focus?.board ? `[data-board="${focus.board}"]` : document.activeElement === document.body && document.hasFocus() ? kept : null;
  kept = saving ? key : null;
  where.replaceChildren(
    ...[
      boardPills(boards, board, (b) => ((board = b), (others = ''), draw(), drawOthers())),
      columnButtons(board, at, move, saving),
      at && h('button', { type: 'button', class: 'off', 'data-column': 'off', disabled: saving, onclick: () => move(null) }, icon('off'), t('Take off the board')),
      !board.columns.length && h('p', {}, t('This board has no columns yet.')),
    ].filter(Boolean),
  );
  if (key) (where.querySelector(key) || where.querySelector('[data-column]'))?.focus();
}

async function drawOthers() {
  const column = board.columns[columnOf(board, note.tags)];
  if (!column) {
    others = '';
    more.replaceChildren(...(board.columns.length ? [h('p', {}, t('Pick a column to put this note on the board.'))] : []));
    return;
  }
  const now = board;
  const list = await readColumn(board, column);
  if (board !== now || columnOf(board, note.tags) !== board.columns.indexOf(column)) return;
  const rest = list.filter((n) => n.id !== id);
  const key = JSON.stringify([board.id, column.id, column.name, rest.map((n) => [n.id, n.title])]);
  if (others === key) return;
  const fresh = !others.startsWith(JSON.stringify([board.id, column.id]).slice(0, -1));
  others = key;
  more.replaceChildren(
    h('h2', {}, t('Also in {column}', { column: column.name })),
    rest.length ? h('div', { class: 'others' }, rest.map((n) => h('button', { type: 'button', 'data-color': n.color || '', onclick: () => ui.openNote(n.id) }, n.locked && icon('lock'), h('span', { class: 'label' }, titleOf(n))))) : h('p', {}, t('Nothing else yet.')),
  );
  if (fresh) animate(more, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }]);
}

async function load(now) {
  if (now.id !== id) {
    note = null;
    others = '';
    where.replaceChildren(...skeletons(3));
    more.replaceChildren();
  }
  id = now.id;
  try {
    const first = !boards.length;
    const [read, kept, view] = await Promise.all([notes.get(now.id), readBoards(), first ? readView() : null]);
    if (now.id !== id || saving) return;
    boards = kept;
    board = boards.find((b) => b.id === (board?.id || view?.board)) || boards[0];
    // The board the note is on, unless the person is looking at another for this note.
    if (!note) board = placeOf(boards, read.tags, board).board;
    note = read;
    draw();
    await drawOthers();
  } catch (e) {
    if (now.id === id && !note) where.replaceChildren(h('p', {}, e.code === 'locked' ? t('Locked notes stay off the board.') : t("Couldn't read this note. It loads again when it changes.")));
  }
}

async function move(column) {
  if (saving || column === board.columns[columnOf(board, note.tags)]) return;
  const was = note;
  const fields = moveLabels(board, [note], column);
  saving = true;
  note = { ...note, tags: withLabels(note.tags, fields) };
  draw();
  try {
    const { notes: saved, failed } = await notes.updateMany([note.id], fields);
    if (failed.length) throw new Error(failed[0].code);
    if (saved[0].id === id) note = { ...note, ...saved[0] };
  } catch (e) {
    if (was.id === id) note = was;
    ui.toast(e.code === 'rate_limited' ? t('That was a lot of changes at once. Wait a minute and try again.') : t("Couldn't move the note. Try again."));
  }
  saving = false;
  if (!note) return;
  draw();
  drawOthers().catch(() => {});
}

connect().then(async ({ language }) => {
  await speak(language);
  onContext((c) => c.note && load(c.note));
  // Cards moved elsewhere: the list of what else is in this column. (The open note itself comes with the context.)
  notes.onChange((list) => note && !saving && list.some((n) => n.id !== id) && drawOthers().catch(() => {}));
});
