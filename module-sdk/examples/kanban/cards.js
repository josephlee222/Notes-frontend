// One card: its node is made once and then kept up to date part by part, so what is being typed in it, its focus and its
// animations survive a refresh.
import { isLate, otherLabels } from './board.js';
import { itemsIn, plain } from './checklist.js';
import { animate, grow, h, icon } from './dom.js';
import { dayText, longDate, momentText, t, titleOf, tn } from './i18n.js';
import { addItem, readText, rename, tickItem } from './actions.js';
import { canEdit, render, state } from './state.js';
import { onKeys } from './ui.js';

/** Whether a card's title and text can be changed. (How a note is organised always can, unless it is locked.) */
export const canWrite = (card) => canEdit(card) && card.permission !== 'view';

const MOST = 40; // checklist items on a card; the rest are in the note

/** What a card's date is about: { text, title, late, icon }, or null. */
function dateChip(card, done) {
  const late = !done && isLate(card);
  if (card.reminder_at) return { text: momentText(card.reminder_at), title: longDate(new Date(card.reminder_at)), late, icon: 'date' };
  if (card.due) return { text: dayText(card.due), title: t('The earliest date in its checklist'), late, icon: 'date' };
  return null;
}

/** Make one part of a card again when what it shows changed. */
function fill(node, key, make) {
  if (node.key === key) return;
  node.key = key;
  const kids = [make()].flat(2).filter(Boolean);
  node.replaceChildren(...kids);
  node.hidden = !kids.length;
}

export function makeCard(id) {
  const part = (cls, tag = 'div') => h(tag, { class: cls, hidden: true });
  const parts = { cover: part('cover'), labels: part('labels'), title: part('title'), excerpt: part('excerpt'), meta: part('meta'), list: part('checklist') };
  const more = h('button', { type: 'button', class: 'more', tabindex: '-1', 'aria-haspopup': 'menu', 'aria-label': t('More'), title: t('More') }, icon('more'));
  const node = h('li', { class: 'card', 'data-id': id, tabindex: '-1' }, Object.values(parts), more);
  node.parts = parts;
  return node;
}

/** Bring a card's node up to date. column: the one it is in. */
export function updateCard(node, card, column) {
  const { parts } = node;
  const { board } = state;
  const title = titleOf(card);
  const open = state.open.has(card.id);
  node.dataset.id = card.id;
  node.dataset.color = card.color || '';
  node.classList.toggle('saving', !!card.saving);
  node.classList.toggle('fixed', !canEdit(card));
  node.classList.toggle('failed', !!card.failed);
  node.lastChild.hidden = !!card.temp; // the menu: nothing to do with it yet
  node.setAttribute('aria-label', title);

  fill(parts.cover, card.image || '', () => card.image && h('img', { src: card.image, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false', referrerpolicy: 'no-referrer', onerror: (e) => (e.target.parentNode.hidden = true) }));
  const labels = otherLabels(board, card.tags);
  fill(parts.labels, labels.join('\n'), () => labels.map((l) => h('span', {}, l)));

  if (state.renaming === card.id) fill(parts.title, 'renaming', () => titleBox(card));
  else {
    fill(parts.title, JSON.stringify([title, card.title, card.locked, card.pinned]), () => [
      card.locked && icon('lock'),
      h('span', { class: card.locked || !card.title?.trim() ? 'untitled' : null }, title),
      card.pinned && icon('pin'),
    ]);
  }
  fill(parts.excerpt, card.excerpt || '', () => card.excerpt && document.createTextNode(card.excerpt));

  const date = dateChip(card, column?.done);
  const { tasks } = card;
  fill(parts.meta, JSON.stringify([date, tasks, open, card.shared, card.permission, card.failed]), () => [
    card.failed && [h('span', { class: 'chip late' }, t('Not saved')), h('button', { type: 'button', class: 'chip', 'data-do': 'retry' }, t('Try again')), h('button', { type: 'button', class: 'chip', 'data-do': 'discard' }, t('Remove'))],
    date &&
      (state.reminders && canEdit(card)
        ? h('button', { type: 'button', class: `chip date${date.late ? ' late' : ''}`, 'data-do': 'date', title: date.title, 'aria-label': `${date.title}${date.late ? `, ${t('Overdue')}` : ''}` }, icon(date.icon), date.text)
        : h('span', { class: `chip date${date.late ? ' late' : ''}`, title: date.title }, icon(date.icon), date.text)),
    tasks &&
      h(
        'button',
        { type: 'button', class: `chip tasks${tasks.done === tasks.total ? ' all' : ''}`, 'data-do': 'checklist', 'aria-expanded': String(open), 'aria-label': t('Checklist, {done} of {total} done', tasks) },
        h('span', { class: 'ring', style: { '--part': tasks.total ? tasks.done / tasks.total : 0 } }, tasks.done === tasks.total && icon('check')),
        `${tasks.done}/${tasks.total}`,
        icon('down', 'turn'),
      ),
    card.shared && h('span', { class: 'chip plain', title: card.permission === 'view' ? t('Shared with you to view') : t('Shared with you') }, icon('people')),
  ]);
  // The ring runs to where it is now.
  const part = tasks?.total ? tasks.done / tasks.total : 0;
  if (node.part != null && node.part !== part) animate(parts.meta.querySelector('.ring') || node, [{ '--part': node.part }, { '--part': part }], { duration: 300 });
  node.part = part;
  updateList(node, card, open);
}

// ---- The title, being typed ------------------------------------------------------------------------------------------

function titleBox(card) {
  let over = false;
  const finish = (save) => {
    if (over) return;
    over = true;
    state.renaming = null;
    const text = area.value.replace(/\s+/g, ' ').trim();
    if (save && state.cards.has(card.id)) rename(card.id, text);
    else render();
  };
  const area = grow(h('textarea', { rows: 1, 'aria-label': t('Title'), maxLength: 200 }));
  area.value = card.title || '';
  const leave = (save) => {
    const node = area.closest('.card');
    finish(save);
    node?.focus();
  };
  onKeys(area, { enter: () => leave(true), escape: () => leave(false) });
  // (Chromium blurs a field whose card moves on the board, too; app.js gives it the focus back.)
  area.addEventListener('blur', () => setTimeout(() => document.activeElement !== area && finish(true)));
  requestAnimationFrame(() => (area.focus(), area.select()));
  return area;
}

// ---- The checklist, on the card --------------------------------------------------------------------------------------

function updateList(node, card, open) {
  const box = node.parts.list;
  if (!open) {
    if (!box.hidden) box.replaceChildren();
    box.hidden = true;
    return;
  }
  const first = box.hidden;
  box.hidden = false;
  if (first) {
    box.items = h('ul', {});
    box.rest = h('p', { class: 'rest', hidden: true });
    box.replaceChildren(box.items, box.rest, ...(canWrite(card) ? [itemBox(card.id)] : []));
    if (!card.temp) animate(box, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  }
  // Not read yet, or changed elsewhere since.
  if (!card.saving && !card.temp && card.base?.updated_at !== card.updated_at && box.asked !== card.updated_at) {
    box.asked = card.updated_at;
    readText(card.id).catch(() => (box.asked = null));
  }
  if (card.content == null) {
    if (!box.items.children.length) box.items.append(...Array.from({ length: Math.min(card.tasks?.total || 0, 6) }, () => h('li', { class: 'skeleton' })));
    return;
  }
  const all = itemsIn(card.content);
  const items = all.slice(0, MOST);
  const rows = box.items.children;
  if (rows[0]?.className === 'skeleton') box.items.replaceChildren();
  while (rows.length > items.length) rows[rows.length - 1].remove();
  items.forEach((item, i) => {
    if (!rows[i]) box.items.append(itemRow(card.id));
    const { check, text, due } = rows[i].parts;
    rows[i].item = item;
    rows[i].className = item.done ? 'done' : '';
    rows[i].style.setProperty('--depth', item.depth);
    check.checked = item.done;
    check.disabled = !canWrite(card);
    const words = plain(item.text.slice(0, 1000));
    if (text.textContent !== words) text.textContent = words;
    due.hidden = !item.due;
    due.textContent = item.due ? dayText(item.due) : '';
    due.className = item.due && !item.done && isLate({ due: item.due }) ? 'late' : '';
  });
  box.rest.hidden = all.length <= MOST;
  if (!box.rest.hidden) box.rest.textContent = tn(all.length - MOST, '{n} more in the note', '{n} more in the note');
}

function itemRow(id) {
  const check = h('input', { type: 'checkbox', onchange: (e) => tickItem(e.target.closest('.card')?.dataset.id || id, row.item, check.checked) });
  const text = h('span', {});
  const due = h('time', { hidden: true });
  const row = h('li', {}, h('label', {}, check, text, due));
  row.parts = { check, text, due };
  return row;
}

function itemBox(id) {
  const input = h('input', { type: 'text', class: 'add-item', placeholder: t('Add an item'), 'aria-label': t('Add an item'), autocomplete: 'off', enterkeyhint: 'done' });
  onKeys(input, {
    enter: () => {
      const text = input.value.trim();
      if (!text || state.cards.get(id)?.content == null) return;
      input.value = '';
      addItem(id, text);
    },
    escape: () => (input.value ? (input.value = '') : input.closest('.card').focus()),
  });
  return input;
}

/** Show or hide a card's checklist; with `type`, ready to add an item. */
export function toggleList(id, on = !state.open.has(id), type = false) {
  if (on) state.open.add(id);
  else state.open.delete(id);
  render();
  if (type) document.querySelector(`.card[data-id="${CSS.escape(id)}"] .add-item`)?.focus();
}
