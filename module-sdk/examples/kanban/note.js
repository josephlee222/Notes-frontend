// What the side panel and the menu action share: which boards there are, where a note is on them, and the buttons to put
// it in a column.
import { boardOf, columnOf } from './board.js';
import { h } from './dom.js';
import { t } from './i18n.js';

/** Where a note is: { board, column }; column null when it isn't on a board. first: the board to look at first. */
export function placeOf(boards, tags, first) {
  const board = boardOf(boards, tags, first);
  return { board: board || first || boards[0], column: board ? board.columns[columnOf(board, tags)] : null };
}

/** Pills to pick a board with; nothing when there is only one. */
export const boardPills = (boards, now, onPick) =>
  boards.length < 2
    ? null
    : h('div', { class: 'boards', role: 'radiogroup', 'aria-label': t('Board') }, boards.map((b) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(b.id === now.id), 'data-board': b.id, onclick: () => onPick(b) }, b.name)));

/** One button for each column of a board; the note is in `now` (may be null). */
export const columnButtons = (board, now, onPick, disabled = false) =>
  h(
    'div',
    { class: 'pick', role: 'group', 'aria-label': t('Column') },
    board.columns.map((c) =>
      h('button', { type: 'button', 'aria-pressed': String(c.id === now?.id), 'data-column': c.id, disabled, onclick: () => onPick(c) }, h('span', { class: 'dot', 'data-color': c.color || 'none' }), h('span', { class: 'label' }, c.name)),
    ),
  );
