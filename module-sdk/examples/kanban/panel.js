// The side panel: which column the open note is in, and what else is there. Picking a column moves the note.
import { COLUMNS, el, placeOf, tagsIn } from './board.js';
import { connect, notes, onContext, ui } from './notes-sdk.js';

const pick = document.getElementById('pick');
const more = document.getElementById('more');
let note = null; // the note as last read
let id = null;
let saving = false;
let others = null; // { column, list } last drawn, so a refresh with the same cards doesn't blink

const loading = (n) => Array.from({ length: n }, () => el('div', 'skeleton'));

function draw() {
  const at = placeOf(note.tags);
  const locked = note.permission === 'view';
  const focus = document.activeElement?.dataset?.column;
  const button = (name, column) => {
    const b = el('button', column < 0 ? 'off' : '', name);
    b.dataset.column = column;
    b.disabled = locked || saving;
    if (column >= 0) b.setAttribute('aria-pressed', String(column === at));
    b.onclick = () => move(column);
    return b;
  };
  pick.replaceChildren(...COLUMNS.map((c, i) => button(c.name, i)), ...(at >= 0 && !locked ? [button('Take off the board', -1)] : []));
  if (locked) pick.append(el('p', null, 'You can only view this note, so it stays where it is.'));
  if (focus != null) pick.querySelector(`[data-column="${focus}"]`)?.focus();
}

async function drawOthers() {
  const column = placeOf(note.tags);
  if (column < 0) {
    others = null;
    more.replaceChildren(el('p', null, 'Pick a column to put this note on the board.'));
    return;
  }
  const { notes: list } = await notes.list({ label: COLUMNS[column].label, limit: 50 });
  if (placeOf(note.tags) !== column) return;
  const rest = list.filter((n) => n.id !== id);
  const key = JSON.stringify([column, rest.map((n) => [n.id, n.title])]);
  if (others === key) return;
  others = key;
  const box = el('div', 'others');
  box.append(
    ...rest.map((n) => {
      const b = el('button', null, n.locked ? 'Locked note' : n.title?.trim() || 'Untitled');
      b.onclick = () => ui.openNote(n.id);
      return b;
    }),
  );
  more.replaceChildren(el('h2', null, `Also in ${COLUMNS[column].name}`), rest.length ? box : el('p', null, 'Nothing else yet.'));
}

async function load(now) {
  if (now.id !== id) {
    note = null;
    others = null;
    pick.replaceChildren(...loading(3));
    more.replaceChildren();
  }
  id = now.id;
  try {
    const read = await notes.get(now.id);
    if (now.id !== id || saving) return;
    note = read;
    draw();
    await drawOthers();
  } catch (e) {
    if (now.id === id && !note) pick.replaceChildren(el('p', null, e.code === 'locked' ? 'Locked notes stay off the board.' : "Couldn't read this note. It loads again when it changes."));
  }
}

async function move(column) {
  if (saving || column === placeOf(note.tags)) return;
  const was = note;
  saving = true;
  note = { ...note, tags: tagsIn(note.tags, column) };
  draw();
  try {
    note = await notes.change(was, (now) => ({ tags: tagsIn(now.tags, column) }));
  } catch (e) {
    note = was;
    ui.toast(e.code === 'rate_limited' ? e.message : "Couldn't move the note. Try again.");
  }
  saving = false;
  draw();
  drawOthers().catch(() => {});
}

connect().then(() => {
  onContext((c) => c.note && load(c.note));
  // Cards moved elsewhere: the list of what else is in this column. (The open note itself comes with the context.)
  notes.onChange((list) => note && !saving && list.some((n) => n.id !== id) && drawOthers().catch(() => {}));
});
