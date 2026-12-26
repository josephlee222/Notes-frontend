// Pieces that several views of the page draw.
import { el, icon } from './dom.js';
import { relative, t, tn } from './words.js';

export const now = () => Date.now() / 1000;
export const chip = (text, cls = '') => el('span', { class: `chip ${cls}`.trim() }, text);
export const spinner = () => el('span', { class: 'spinner', 'aria-hidden': 'true' });
export const iconButton = (name, label, onclick, more) => el('button', { class: 'icon-button', type: 'button', 'aria-label': label, title: label, onclick, ...more }, icon(name));

/** How far a deck is: learnt for long, learnt, being learnt, and the rest. */
export function meter(c) {
  const part = (n, cls) => el('i', { class: cls, style: `width:${c.total ? (n / c.total) * 100 : 0}%` });
  return el('div', { class: 'meter', 'aria-hidden': 'true' }, part(c.learnt, ''), part(c.learning, 'learning'));
}

/** What there is to do in a deck or a topic today, as chips, or when there is something again. `fresh`: new cards today. */
export function todo(c, fresh, rest) {
  if (c.due + fresh > 0) return [c.due > 0 && chip(tn(c.due, '{n} due', '{n} due'), 'due'), fresh > 0 && chip(tn(fresh, '{n} new', '{n} new'))].filter(Boolean);
  return [el('span', { class: 'later' }, c.next ? t('Next {when}', { when: relative(c.next, now()) }) : rest)];
}
