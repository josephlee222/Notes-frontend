// The cards that open from a column's name and from the handle in front of a row.
import { h } from './dom.js';
import { t } from './i18n.js';
import { button, closePopover, popover, select } from './ui.js';

// (Two of them side by side: they are the same thing, one way and the other.)
const pair = (...buttons) => h('div', { class: 'pair' }, buttons);
const pick = (label, icon, onPick, more = {}) =>
  button(label, {
    icon,
    onclick: () => {
      closePopover();
      onPick();
    },
    ...more,
  });

/** What a column's total can be, by the function's name. */
export const totals = () => [
  ['', t('No total')],
  ['sum', t('Sum')],
  ['average', t('Average')],
  ['min', t('Smallest')],
  ['max', t('Largest')],
  ['median', t('Middle value')],
  ['count', t('How many')],
];

/**
 * A column's card. col: { name, kind, formula, total, sorted: 'up' | 'down' | '', sorts: whether it can be sorted by, first, last, only };
 * on: { sort(way), rename(), formula(), total(name), move(by), add(at), remove() }
 */
export function columnMenu(anchor, col, on) {
  const own = col.total && !totals().some(([name]) => name === col.total) ? [[col.total, t('A formula of its own')]] : [];
  const [up, down] = {
    number: [t('Smallest first'), t('Largest first')],
    date: [t('Earliest first'), t('Latest first')],
    text: [t('A to Z'), t('Z to A')],
  }[col.kind];
  return popover(
    anchor,
    h(
      'div',
      { class: 'menu' },
      pair(
        pick(up, 'up', () => on.sort(col.sorted === 'up' ? '' : 'up'), { disabled: !col.sorts, 'aria-pressed': String(col.sorted === 'up') }),
        pick(down, 'down', () => on.sort(col.sorted === 'down' ? '' : 'down'), { disabled: !col.sorts, 'aria-pressed': String(col.sorted === 'down') }),
      ),
      pair(pick(t('Rename'), 'rename', on.rename), pick(col.formula ? t('Change formula') : t('Add a formula'), 'calculate', on.formula)),
      h(
        'div',
        { class: 'row' },
        h('span', { 'aria-hidden': 'true' }, t('Total')),
        select(t('Total'), [...totals(), ...own], col.total, (name) => {
          closePopover();
          on.total(name);
        }),
      ),
      h('hr'),
      pair(pick(t('Move left'), 'left', () => on.move(-1), { disabled: col.first }), pick(t('Move right'), 'right', () => on.move(1), { disabled: col.last })),
      pair(pick(t('Add before'), 'add', () => on.add(0)), pick(t('Add after'), 'add', () => on.add(1))),
      pick(t('Delete column'), 'delete', on.remove, { class: 'danger', disabled: col.only }),
    ),
    { label: col.name || t('Column') },
  );
}

/** A row's card. row: { label, foot, first, last, sorted }; on: { add(at), move(by), copy(), remove() } */
export function rowMenu(anchor, row, on) {
  return popover(
    anchor,
    h(
      'div',
      { class: 'menu' },
      !row.foot && pair(pick(t('Add above'), 'add', () => on.add(0)), pick(t('Add below'), 'add', () => on.add(1))),
      !row.sorted && pair(pick(t('Move up'), 'up', () => on.move(-1), { disabled: row.first }), pick(t('Move down'), 'down', () => on.move(1), { disabled: row.last })),
      !row.foot && pick(t('Make a copy'), 'copy', on.copy),
      pick(t('Delete row'), 'delete', on.remove, { class: 'danger' }),
    ),
    { label: row.label },
  );
}
