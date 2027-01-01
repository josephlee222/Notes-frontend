// One card: its node is made once and then kept up to date part by part, so what is being typed in it, its focus and its
// animations survive a refresh.
import { animate, button, dateText, dayText, el, grow, icon, momentText, onKeys, refill, t, titleOf, tn } from 'notes-kit';
import CHECK from 'notes-kit/icons/Check';
import DATE from 'notes-kit/icons/EventOutlined';
import DOWN from 'notes-kit/icons/ExpandMore';
import LOCK from 'notes-kit/icons/LockOutlined';
import MORE from 'notes-kit/icons/MoreVert';
import PEOPLE from 'notes-kit/icons/PeopleAltOutlined';
import PIN from 'notes-kit/icons/PushPinOutlined';
import { addItem, readText, rename, tickItem } from './actions.js';
import { isLate, otherLabels } from './board.js';
import { itemsIn, plain } from './checklist.js';
import { canEdit, render, state } from './state.js';

/** Whether a card's title and text can be changed. (How a note is organised always can, unless it is locked.) */
export const canWrite = (card) => canEdit(card) && card.permission !== 'view';

const MOST = 40; // checklist items on a card; the rest are in the note
const LONG = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' };

/** What a card's date is about: { text, title, late }, or null. */
function dateChip(card, done) {
  const late = !done && isLate(card);
  if (card.reminder_at) return { text: momentText(card.reminder_at), title: dateText(card.reminder_at, LONG), late };
  if (card.due) return { text: dayText(card.due), title: t('The earliest date in its checklist'), late };
  return null;
}

/** Make one part of a card again when what it shows changed. */
const fill = (node, key, make) => refill(node, key, make) && (node.hidden = !node.hasChildNodes());

export function makeCard(id) {
  const part = (name) => el('div', { class: name, hidden: true });
  const parts = { cover: part('cover'), labels: part('labels'), title: part('title'), excerpt: part('excerpt'), meta: part('meta'), list: part('checklist') };
  const more = button(t('More'), { icon: MORE, round: true, class: 'more', tabindex: '-1', 'aria-haspopup': 'menu' });
  const node = el('li', { class: 'card', 'data-id': id, tabindex: '-1' }, Object.values(parts), more);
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

  fill(parts.cover, card.image || '', () => (card.image ? el('img', { src: card.image, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false', referrerpolicy: 'no-referrer', onerror: (e) => (e.target.parentNode.hidden = true) }) : null));
  const labels = otherLabels(board, card.tags);
  fill(parts.labels, labels.join('\n'), () => labels.map((l) => el('span', null, l)));

  if (state.renaming === card.id) fill(parts.title, 'renaming', () => titleBox(card));
  else {
    fill(parts.title, JSON.stringify([title, card.title, card.locked, card.pinned]), () => [
      card.locked && icon(LOCK),
      el('span', { class: card.locked || !card.title?.trim() ? 'untitled' : null }, title),
      card.pinned && icon(PIN),
    ]);
  }
  fill(parts.excerpt, card.excerpt || '', () => card.excerpt || null);

  const date = dateChip(card, column?.done);
  const { tasks } = card;
  // (data-key: the focus goes to the same one again when they are made anew.)
  const chip = (what, { class: name = '', ...props }, ...inside) => el('button', { type: 'button', class: `chip ${name}`, 'data-do': what, 'data-key': `${card.id} ${what}`, ...props }, inside);
  fill(parts.meta, JSON.stringify([date, tasks, open, card.shared, card.permission, card.failed]), () => [
    card.failed && [el('span', { class: 'chip late' }, t('Not saved')), chip('retry', {}, t('Try again')), chip('discard', {}, t('Remove'))],
    date &&
      (state.reminders && canEdit(card)
        ? chip('date', { class: `date${date.late ? ' late' : ''}`, title: date.title, 'aria-label': `${date.title}${date.late ? `, ${t('Overdue')}` : ''}` }, icon(DATE), date.text)
        : el('span', { class: `chip date${date.late ? ' late' : ''}`, title: date.title }, icon(DATE), date.text)),
    tasks &&
      chip(
        'checklist',
        { class: `tasks${tasks.done === tasks.total ? ' all' : ''}`, 'aria-expanded': String(open), 'aria-label': t('Checklist, {done} of {total} done', tasks) },
        el('span', { class: 'ring', style: { '--part': tasks.total ? tasks.done / tasks.total : 0 } }, tasks.done === tasks.total && icon(CHECK)),
        `${tasks.done}/${tasks.total}`,
        icon(DOWN, 'turn'),
      ),
    card.shared && el('span', { class: 'chip plain', title: card.permission === 'view' ? t('Shared with you to view') : t('Shared with you') }, icon(PEOPLE)),
  ]);
  // The ring runs to where it is now. (Not `part`: every element has one of its own.)
  const ticked = tasks?.total ? tasks.done / tasks.total : 0;
  if (node.ticked != null && node.ticked !== ticked) animate(parts.meta.querySelector('.ring') || node, [{ '--part': node.ticked }, { '--part': ticked }], { duration: 300 });
  node.ticked = ticked;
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
  const area = grow(el('textarea', { rows: 1, 'aria-label': t('Title'), maxLength: 200 }, card.title));
  const leave = (save) => {
    const node = area.closest('.card');
    finish(save);
    node?.focus();
  };
  onKeys(area, { enter: () => leave(true), escape: () => leave(false) });
  // (Chromium blurs a field whose card moves on the board, too; keepFocus() gives it the focus back.)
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
    box.items = el('ul');
    box.rest = el('p', { class: 'rest', hidden: true });
    box.replaceChildren(box.items, box.rest, ...(canWrite(card) ? [itemBox(card.id)] : []));
    if (!card.temp) animate(box, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  }
  // Not read yet, or changed elsewhere since.
  if (!card.saving && !card.temp && card.base?.updated_at !== card.updated_at && box.asked !== card.updated_at) {
    box.asked = card.updated_at;
    readText(card.id).catch(() => (box.asked = null));
  }
  if (card.content == null) {
    if (!box.items.children.length) box.items.append(...Array.from({ length: Math.min(card.tasks?.total || 0, 6) }, () => el('li', { class: 'skeleton' })));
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
  const check = el('input', { type: 'checkbox', onchange: (e) => tickItem(e.target.closest('.card')?.dataset.id || id, row.item, check.checked) });
  const text = el('span');
  const due = el('time', { hidden: true });
  const row = el('li', null, el('label', null, check, text, due));
  row.parts = { check, text, due };
  return row;
}

function itemBox(id) {
  const input = el('input', { type: 'text', class: 'add-item', placeholder: t('Add an item'), 'aria-label': t('Add an item'), autocomplete: 'off', enterkeyhint: 'done' });
  return onKeys(input, {
    enter: () => {
      const text = input.value.trim();
      if (!text || state.cards.get(id)?.content == null) return;
      input.value = '';
      addItem(id, text);
    },
    escape: () => (input.value ? (input.value = '') : input.closest('.card').focus()),
  });
}

/** Show or hide a card's checklist; with `type`, ready to add an item. */
export function toggleList(id, on = !state.open.has(id), type = false) {
  if (on) state.open.add(id);
  else state.open.delete(id);
  render();
  if (type) document.querySelector(`.card[data-id="${CSS.escape(id)}"] .add-item`)?.focus();
}
