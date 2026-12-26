// The note menu's "Add to board". With one board, a note that isn't on it goes to the first column and the action is
// over, without a dialog. Else there is something to pick: a board, a column, or to take the note off.
import { moveLabels } from './board.js';
import { h, icon } from './dom.js';
import { speak, t } from './i18n.js';
import { boardPills, columnButtons, placeOf } from './note.js';
import { connect, fitHeight, notes, ui } from './notes-sdk.js';
import { readBoards, readView } from './store.js';

const main = document.querySelector('main');

async function put(note, board, column, only = false) {
  main.querySelectorAll('button').forEach((b) => (b.disabled = true));
  try {
    const { failed } = await notes.updateMany([note.id], moveLabels(board, [note], column));
    if (failed.length) throw new Error(failed[0].code);
    ui.toast(!column ? t('Taken off the board') : only ? t('Moved to {column}', { column: column.name }) : t('Moved to {column} on {board}', { column: column.name, board: board.name }));
  } catch (e) {
    ui.toast(e.code === 'rate_limited' ? t('That was a lot of changes at once. Wait a minute and try again.') : t("Couldn't add the note to the board. Try again."));
  }
  ui.close();
}

function choose(note, boards, { board, column }) {
  const focus = document.activeElement?.dataset?.board;
  main.replaceChildren(
    ...[
      h('p', {}, column ? t('This note is in {column}. Move it to:', { column: column.name }) : t('Where should this note go?')),
      boardPills(boards, board, (b) => choose(note, boards, placeOf([b], note.tags))),
      columnButtons(board, column, (c) => (c === column ? ui.close() : put(note, board, c, boards.length === 1))),
      column && h('button', { type: 'button', class: 'off', onclick: () => put(note, board, null) }, icon('off'), t('Take off the board')),
      !board.columns.length && h('p', {}, t('This board has no columns yet.')),
    ].filter(Boolean),
  );
  if (focus) main.querySelector(`[data-board="${focus}"]`)?.focus();
  fitHeight();
}

connect()
  .then(async ({ context, language }) => {
    await speak(language); // (a first board gets its names in this language)
    const [note, boards, view] = await Promise.all([notes.get(context.note.id), readBoards(), readView()]);
    const place = placeOf(boards, note.tags, boards.find((b) => b.id === view.board));
    if (boards.length === 1 && !place.column && place.board.columns.length) await put(note, place.board, place.board.columns[0], true);
    else choose(note, boards, place);
  })
  .catch((e) => {
    ui.toast(e.code === 'locked' ? t('Locked notes stay off the board.') : t("Couldn't read this note. Try again."));
    ui.close();
  });
