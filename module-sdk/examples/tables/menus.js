// The cards that open from a column's name and from the handle in front of a row.
import ADD from 'notes-kit/icons/Add';
import LEFT from 'notes-kit/icons/ArrowBack';
import DOWN from 'notes-kit/icons/ArrowDownward';
import RIGHT from 'notes-kit/icons/ArrowForward';
import UP from 'notes-kit/icons/ArrowUpward';
import CALCULATE from 'notes-kit/icons/CalculateOutlined';
import COPY from 'notes-kit/icons/ContentCopy';
import DELETE from 'notes-kit/icons/DeleteOutlined';
import RENAME from 'notes-kit/icons/EditOutlined';
import { button, closePopover, el, popover, select, t } from 'notes-kit';

// (Two of them side by side: they are the same thing, one way and the other.)
const pair = (...buttons) => el('div', { class: 'pair' }, buttons);
const pick = (label, icon, onPick, { class: name = '', ...more } = {}) =>
  button(label, {
    icon,
    class: `text ${name}`,
    onclick: () => {
      closePopover();
      onPick();
    },
    ...more,
  });

/** What a column's total can be, by the function's name. */
const totals = () => [
  { value: '', label: t('No total') },
  { value: 'sum', label: t('Sum') },
  { value: 'average', label: t('Average') },
  { value: 'min', label: t('Smallest') },
  { value: 'max', label: t('Largest') },
  { value: 'median', label: t('Middle value') },
  { value: 'count', label: t('How many') },
];

/**
 * A column's card. col: { name, kind, formula, total, sorted: 'up' | 'down' | '', sorts: whether it can be sorted by, first, last, only };
 * on: { sort(way), rename(), formula(), total(name), move(by), add(at), remove() }
 */
export function columnMenu(anchor, col, on) {
  const own = col.total && !totals().some(({ value }) => value === col.total) ? [{ value: col.total, label: t('A formula of its own') }] : [];
  const [up, down] = {
    number: [t('Smallest first'), t('Largest first')],
    date: [t('Earliest first'), t('Latest first')],
    text: [t('A to Z'), t('Z to A')],
  }[col.kind];
  return popover(
    anchor,
    [
      pair(
        pick(up, UP, () => on.sort(col.sorted === 'up' ? '' : 'up'), { disabled: !col.sorts, 'aria-pressed': String(col.sorted === 'up') }),
        pick(down, DOWN, () => on.sort(col.sorted === 'down' ? '' : 'down'), { disabled: !col.sorts, 'aria-pressed': String(col.sorted === 'down') }),
      ),
      pair(pick(t('Rename'), RENAME, on.rename), pick(col.formula ? t('Change formula') : t('Add a formula'), CALCULATE, on.formula)),
      el(
        'div',
        { class: 'row' },
        el('span', { 'aria-hidden': 'true' }, t('Total')),
        select(t('Total'), [...totals(), ...own], col.total, (name) => {
          closePopover();
          on.total(name);
        }).el,
      ),
      el('hr'),
      pair(pick(t('Move left'), LEFT, () => on.move(-1), { disabled: col.first }), pick(t('Move right'), RIGHT, () => on.move(1), { disabled: col.last })),
      pair(pick(t('Add before'), ADD, () => on.add(0)), pick(t('Add after'), ADD, () => on.add(1))),
      pick(t('Delete column'), DELETE, on.remove, { class: 'danger', disabled: col.only }),
    ],
    { label: col.name || t('Column') },
  );
}

/** A row's card. row: { label, foot, first, last, sorted }; on: { add(at), move(by), copy(), remove() } */
export function rowMenu(anchor, row, on) {
  return popover(
    anchor,
    [
      !row.foot && pair(pick(t('Add above'), ADD, () => on.add(0)), pick(t('Add below'), ADD, () => on.add(1))),
      !row.sorted && pair(pick(t('Move up'), UP, () => on.move(-1), { disabled: row.first }), pick(t('Move down'), DOWN, () => on.move(1), { disabled: row.last })),
      !row.foot && pick(t('Make a copy'), COPY, on.copy),
      pick(t('Delete row'), DELETE, on.remove, { class: 'danger' }),
    ],
    { label: row.label },
  );
}
