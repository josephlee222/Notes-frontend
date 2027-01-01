// Talking to the person. Everything here is translated by itself: toast('Goal reached!') needs no t().
import { confirm as question, ask as prompt, dialog, el, t as word } from 'notes-kit';
import { t } from './texts.js';
import { message } from './when.js';

const words = (text) => (text == null ? text : t(text));

/** A message for a moment: toast('Goal reached!'). undo: puts a button Undo in it, toast('{title} was deleted', { undo: () => data.books.push(book), title }). */
export const toast = (text, { undo, action, ...values } = {}) => message(t(text, values), { undo, action });

/** Whether to go on: if (await confirm('Delete this book?', { ok: 'Delete', danger: true })) … text: more about it. */
export const confirm = (title, { text, ok = word('OK'), danger = false, ...values } = {}) => question({ title: t(title, values), text: text && t(text, values), ok: words(ok), danger });

/** Ask for a line of text: const name = await ask('What is it called?'). Null when it was dismissed. value: what is there already; label: over the field; hint: in it, while it is empty; ok: the button. */
export const ask = (title, { value = '', label = '', hint, ok = word('OK'), most = 200, ...values } = {}) =>
  prompt({ title: t(title, values), value: String(value ?? ''), label: words(label), ...(!label && { 'aria-label': t(title, values) }), placeholder: words(hint) || '', ok: words(ok), maxLength: most });

/** Let the person pick one: const size = await choose('Which size?', ['Small', 'Large']). A press on one is the answer. Gives the one that was picked, null when it was
 *  dismissed. They may be things with a title, such as records. */
export async function choose(title, options) {
  const list = [...(options || [])];
  if (!list.length) return null;
  let take;
  const rows = list.map((o, i) => el('button', { type: 'button', 'data-focus': !i, onclick: () => take(i) }, typeof o === 'object' ? String(o?.title ?? o?.name ?? '') : t(String(o))));
  const onkeydown = (e) => {
    const way = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!way) return;
    e.preventDefault();
    rows.at((rows.indexOf(document.activeElement) + way) % rows.length).focus();
  };
  const at = await dialog({ title: t(title), body: [el('div', { class: 'picks', onkeydown }, rows)], actions: [{ label: word('Cancel'), value: null }], onOpen: ({ finish }) => (take = finish) });
  return at == null ? null : list[at];
}

/** Say something in a window with one button: await tell('How it works', 'Press the plant once a day.'). */
export const tell = (title, text = '') => dialog({ title: t(title), body: text ? [Object.assign(document.createElement('p'), { textContent: t(text) })] : [], actions: [{ label: word('OK'), value: true, primary: true }] });
