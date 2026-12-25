// The note menu's "Add to board". A note that isn't on the board goes to the first column and the action is
// over, without a dialog. One that is already there gets a choice of columns.
import { COLUMNS, el, placeOf, tagsIn } from './board.js';
import { connect, fitHeight, notes, ui } from './notes-sdk.js';

async function put(note, column) {
  try {
    await notes.change(note, (now) => ({ tags: tagsIn(now.tags, column) }));
    ui.toast(`${placeOf(note.tags) < 0 ? 'Added' : 'Moved'} to ${COLUMNS[column].name}`);
  } catch (e) {
    ui.toast(e.code === 'read_only' ? 'You can only view this note' : "Couldn't add the note to the board. Try again.");
  }
  ui.close();
}

function choose(note) {
  const at = placeOf(note.tags);
  document.getElementById('where').textContent = `This note is in ${COLUMNS[at].name}. Move it to:`;
  const buttons = COLUMNS.map((c, i) => {
    const b = el('button', null, c.name);
    b.setAttribute('aria-pressed', String(i === at));
    b.onclick = () => {
      if (i === at) return ui.close();
      buttons.forEach((x, j) => ((x.disabled = true), x.setAttribute('aria-pressed', String(j === i))));
      return put(note, i);
    };
    return b;
  });
  document.getElementById('pick').replaceChildren(...buttons);
  fitHeight();
}

connect()
  .then(({ context }) => notes.get(context.note.id))
  .then((note) => (placeOf(note.tags) < 0 ? put(note, 0) : choose(note)))
  .catch(() => {
    ui.toast("Couldn't read this note. Try again.");
    ui.close();
  });
