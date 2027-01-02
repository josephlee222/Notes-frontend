// Pieces that several views of the page draw.
import { button, el, num, t } from 'notes-kit';
import BACK from 'notes-kit/icons/ArrowBack';
import { bar, onTheme } from 'notes-sdk';
import { relative } from './words.js';

// (Whether the person chose another accent than amber, for which some colours were picked by hand: stats.css and study.css.)
onTheme(({ look }) => document.documentElement.classList.toggle('mixed', (look?.accent ?? 'amber') !== 'amber'));

export const now = () => Date.now() / 1000;
export const chip = (text, cls = '') => el('span', { class: `chip ${cls}`.trim() }, text);
export const spinner = () => el('span', { class: 'spinner', 'aria-hidden': 'true' });

/** How far a deck is: learnt for long, learnt, being learnt, and the rest. */
export function meter(c) {
  const part = (n, cls) => el('i', { class: cls, style: { width: `${c.total ? (n / c.total) * 100 : 0}%` } });
  return el('div', { class: 'meter', 'aria-hidden': 'true' }, part(c.learnt), part(c.learning, 'learning'));
}

/** "3 due" and "5 new", or false where there are none. */
export const dueAndNew = (due, fresh) => [due > 0 && t('{n} due', { n: num(due) }), fresh > 0 && t('{n} new', { n: num(fresh) })];
/** What there is to do in a deck or a topic today, as chips, or when there is something again. `fresh`: new cards today. */
export function todo(c, fresh, rest) {
  const [due, more] = dueAndNew(c.due, fresh);
  return due || more ? [due && chip(due, 'due'), more && chip(more)] : el('span', { class: 'later' }, c.next ? t('Next {when}', { when: relative(c.next, now()) }) : rest);
}

/** What is in the app bar, as buttons for an app that has none. */
export const ownButtons = (actions) => !bar.here && actions.map((a) => a && button(a.label, { icon: a.icon, round: true, 'data-key': a.id, onclick: a.onPress }));
/** The heading of a page further in, with what is over it. (The app bar has all of this where there is one. The heading stays, for people who hear the page.) */
export const heading = (title, { over, back, actions = [] }) =>
  bar.here
    ? el('h1', { class: 'sr', tabIndex: -1, 'data-key': 'title' }, title)
    : el('header', { class: 'head' }, ownButtons([{ id: 'back', icon: BACK, label: t('Go back'), onPress: back }]), el('div', { class: 'head-text' }, over && el('p', null, over), el('h1', { tabIndex: -1, 'data-key': 'title' }, title)), ownButtons(actions));
