// The side panel: which column the open note is in, and what else is there. Picking a column moves the note.
import { animate, button, el, icon, keepFocus, oncePerFrame, refill, start, t, titleOf } from 'notes-kit';
import LOCK from 'notes-kit/icons/LockOutlined';
import { notes, onContext, ui } from 'notes-sdk';
import { columnOf, moveLabels, withLabels } from './board.js';
import { pickers, placeOf } from './note.js';
import { lastBoard, problem, readBoards, readColumn } from './store.js';
import { texts } from './texts.js';

const where = el('section', { id: 'where' });
const more = el('section', { id: 'more', 'aria-live': 'polite' });
let boards = [];
let board = null; // the one shown; the note may be on another, or on none
let note = null; // the note as last read
let id = null;
let saving = false;
let drawn = ''; // the board and the column whose cards are listed

const columnNow = () => board.columns[columnOf(board, note.tags)];

// (The buttons are made anew: not in the middle of a press, which would be lost.)
const draw = oncePerFrame(
  () => {
    if (!note) return; // (another one was opened since)
    const onBoard = (b) => {
      board = b;
      draw();
      drawOthers().catch(() => {});
    };
    keepFocus(where, () => where.replaceChildren(...pickers(boards, { board, column: columnNow() }, { onBoard, onColumn: move, busy: saving })), () => where.querySelector('.pick button'));
  },
  { hold: true },
);

async function drawOthers() {
  const column = columnNow();
  const at = column && `${board.id}/${column.id}`;
  if (!column) {
    drawn = '';
    const hint = board.columns.length ? t('Select a column to add this note') : '';
    refill(more, hint, () => (hint ? el('p', null, hint) : null));
    return;
  }
  const now = board;
  const list = await readColumn(board, column);
  if (board !== now || columnNow() !== column) return;
  const rest = list.filter((n) => n.id !== id);
  // (With the same cards it doesn't blink.)
  const others = () => rest.map((n) => el('button', { type: 'button', class: 'button', 'data-color': n.color || '', onclick: () => ui.openNote(n.id) }, n.locked && icon(LOCK), el('span', { class: 'label' }, titleOf(n))));
  refill(more, JSON.stringify([at, column.name, rest.map((n) => [n.id, n.title])]), () => [el('h2', null, t('Also in {column}', { column: column.name })), rest.length ? el('div', { class: 'others' }, others()) : el('p', null, t('No other cards'))]);
  if (at !== drawn) animate(more, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }]);
  drawn = at;
}

async function load(now) {
  if (now.id !== id) {
    note = null;
    drawn = '';
    where.replaceChildren(...Array.from({ length: 3 }, () => el('div', { class: 'skeleton' })));
    refill(more, '', () => null);
  }
  id = now.id;
  try {
    const first = !boards.length;
    const [read, all, last] = await Promise.all([notes.get(now.id), readBoards(), first && lastBoard()]);
    if (now.id !== id || saving) return;
    boards = all;
    board = boards.find((b) => b.id === (board?.id || last)) || boards[0];
    // The board the note is on, unless the person is looking at another for this note.
    if (!note) board = placeOf(boards, read.tags, board).board;
    note = read;
    draw();
    await drawOthers();
  } catch (e) {
    if (now.id === id && !note) where.replaceChildren(...(e.code === 'locked' ? [el('p', null, t("Locked notes can't be added."))] : [el('p', null, t("Couldn't read note. Try again.")), button(t('Try again'), { class: 'tonal', onclick: () => load(now) })]));
  }
}

async function move(column) {
  if (saving || column?.id === columnNow()?.id) return;
  const was = note;
  const fields = moveLabels(board, [note], column);
  saving = true;
  note = { ...note, tags: withLabels(note.tags, fields) };
  draw();
  try {
    const { notes: saved, failed } = await notes.updateMany([note.id], fields);
    if (failed.length) throw failed[0];
    if (saved[0].id === id) note = { ...note, ...saved[0] };
  } catch (e) {
    if (was.id === id) note = was;
    ui.toast(problem(e, t("Couldn't move note. Try again.")));
  }
  saving = false;
  if (!note) return void load({ id }); // (another note is open by now)
  draw();
  drawOthers().catch(() => {});
}

start({
  texts,
  run() {
    document.body.append(el('main', null, where, more));
    onContext((c) => c.note && load(c.note));
    // Cards moved elsewhere: the list of what else is in this column. (The open note itself comes with the context.)
    notes.onChange((list) => note && !saving && list.some((n) => n.id !== id) && drawOthers().catch(() => {}));
  },
});
