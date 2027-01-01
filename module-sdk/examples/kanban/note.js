// What the side panel and the menu action share: which boards there are, where a note is on them, and the buttons to put
// it in a column.
import { button, el, t } from 'notes-kit';
import OFF from 'notes-kit/icons/RemoveCircleOutlineOutlined';
import { boardOf, columnOf } from './board.js';
import './colours.css';
import './note.css';

/** Where a note is: { board, column }; column null when it isn't on a board. first: the board to look at first. */
export function placeOf(boards, tags, first) {
  const board = boardOf(boards, tags, first);
  return { board: board || first || boards[0], column: board ? board.columns[columnOf(board, tags)] : null };
}

/**
 * All there is to pick for a note in `column` (null: it isn't on this board): another board, with more than one, a column,
 * or to take it off. busy: not now.
 */
export const pickers = (boards, { board, column }, { onBoard, onColumn, busy = false }) => {
  const off = busy && 'true'; // (not `disabled`: that would take the focus away)
  return [
    boards.length > 1 && el('div', { class: 'boards', role: 'radiogroup', 'aria-label': t('Board') }, boards.map((b) => button(b.name, { role: 'radio', 'aria-checked': String(b.id === board.id), 'data-key': b.id, onclick: () => onBoard(b) }))),
    el(
      'div',
      { class: 'pick', role: 'group', 'aria-label': t('Column') },
      board.columns.map((c) =>
        el('button', { type: 'button', class: 'button', 'aria-pressed': String(c.id === column?.id), 'aria-disabled': off, 'data-key': c.id, onclick: () => onColumn(c) }, el('span', { class: 'dot', 'data-color': c.color || 'none' }), el('span', { class: 'label' }, c.name)),
      ),
    ),
    column && button(t('Take off the board'), { icon: OFF, class: 'off', 'aria-disabled': off, 'data-key': 'off', onclick: () => onColumn(null) }),
    !board.columns.length && el('p', null, t('This board has no columns yet.')),
  ].filter(Boolean);
};
