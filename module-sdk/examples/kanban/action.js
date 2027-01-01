// The note menu's "Add to board". With one board, a note that isn't on it goes to the first column and the action is
// over, without a dialog. Else there is something to pick: a board, a column, or to take the note off.
import { el, keepFocus, start, t } from 'notes-kit';
import { fitHeight, notes, ui } from 'notes-sdk';
import { moveLabels } from './board.js';
import { pickers, placeOf } from './note.js';
import { lastBoard, problem, readBoards } from './store.js';
import { texts } from './texts.js';

const main = el('main');

async function put(note, board, column, only = false) {
  main.inert = true;
  try {
    const { failed } = await notes.updateMany([note.id], moveLabels(board, [note], column));
    if (failed.length) throw failed[0];
    ui.toast(!column ? t('Taken off the board') : only ? t('Moved to {column}', { column: column.name }) : t('Moved to {column} on {board}', { column: column.name, board: board.name }));
  } catch (e) {
    ui.toast(problem(e, t("Couldn't add the note to the board. Try again.")));
  }
  ui.close();
}

function choose(note, boards, place) {
  const { board, column } = place;
  const onBoard = (b) => choose(note, boards, placeOf([b], note.tags));
  const onColumn = (c) => (c === column ? ui.close() : put(note, board, c, boards.length === 1));
  keepFocus(main, () => main.replaceChildren(el('p', null, column ? t('This note is in {column}. Move it to:', { column: column.name }) : t('Where should this note go?')), ...pickers(boards, place, { onBoard, onColumn })));
  fitHeight();
}

start({
  texts,
  async run({ context }) {
    document.body.append(main);
    try {
      const [note, boards, last] = await Promise.all([notes.get(context.note.id), readBoards(), lastBoard()]); // (a first board gets its names in this language)
      const place = placeOf(boards, note.tags, boards.find((b) => b.id === last));
      if (boards.length === 1 && !place.column && place.board.columns.length) await put(note, place.board, place.board.columns[0], true);
      else choose(note, boards, place);
    } catch (e) {
      ui.toast(e.code === 'locked' ? t('Locked notes stay off the board.') : t("Couldn't read this note. Try again."));
      ui.close();
    }
  },
});
