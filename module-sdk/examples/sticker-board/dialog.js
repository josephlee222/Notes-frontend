// Dialogs, drawn like the app's own.
import { animate, el } from './dom.js';
import { t } from './i18n.js';
import { bar } from './notes-sdk.js';

/**
 * body: elements; actions: [{ label, value, primary?, danger? }]. Resolves with the picked action's value (value() if it is a function),
 * or null when it is dismissed. Enter in a one-line field picks the primary one, unless its value() is undefined: then the dialog
 * stays. ready(fn): fn(on) turns the primary button on and off.
 */
export function dialog({ title, body = [], actions, ready, name = '' }) {
  return new Promise((resolve) => {
    let over = false;
    const finish = (value) => {
      if (over || value === undefined) return;
      over = true;
      uncover();
      // (Only when it is gone: before that nothing beside it can have the focus, or be read out.)
      const end = () => (root.close(), root.remove(), resolve(value));
      animate(root, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }).then(end);
    };
    const take = (a) => finish(typeof a.value === 'function' ? a.value() : a.value);
    const primary = actions.find((a) => a.primary);
    const buttons = actions.map((a) => el('button', { type: a.primary ? 'submit' : 'button', class: ['text', a.primary && 'primary', a.danger && 'danger'].filter(Boolean).join(' '), onclick: a.primary ? null : () => take(a) }, a.label));
    const form = el('form', { novalidate: true, onsubmit: (e) => (e.preventDefault(), take(primary)) }, el('h2', { id: 'dialog-title' }, title), el('div', { class: 'body' }, body), el('div', { class: 'actions' }, buttons));
    const root = el('dialog', { class: name, 'aria-labelledby': 'dialog-title' }, form);
    root.addEventListener('cancel', (e) => (e.preventDefault(), finish(null)));
    root.addEventListener('keydown', (e) => e.stopPropagation());
    root.addEventListener('paste', (e) => e.stopPropagation());
    // (Pressed beside it, and let go there too: not when text is selected with the mouse and ends up outside.)
    let beside = false;
    root.addEventListener('pointerdown', (e) => (beside = e.target === root));
    root.addEventListener('click', (e) => e.target === root && beside && finish(null));
    document.body.append(root);
    root.showModal();
    const uncover = bar.cover('dim', () => finish(null));
    ready?.((on) => (buttons[actions.indexOf(primary)].disabled = !on));
    const first = root.querySelector('[data-focus]');
    first?.focus();
    first?.select?.();
    animate(root, [{ opacity: 0, transform: 'scale(0.95)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
  });
}

export const confirm = ({ title, text, ok, danger }) =>
  dialog({ title, body: [el('p', null, text)], actions: [{ label: t('Cancel'), value: null }, { label: ok, value: true, primary: true, danger }] });

/** A name for a board; null when it stays as it was. */
export function askName({ title, value = '', ok }) {
  let on = () => {};
  const clean = () => input.value.replace(/\s+/g, ' ').trim();
  const input = el('input', { type: 'text', value, maxlength: 40, autocomplete: 'off', enterkeyhint: 'done', 'data-focus': true, oninput: () => on(!!clean()) });
  return dialog({
    title,
    body: [el('label', { class: 'field' }, el('span', { class: 'name' }, t('Name')), input)],
    actions: [{ label: t('Cancel'), value: null }, { label: ok, primary: true, value: () => clean() || undefined }],
    ready: (fn) => ((on = fn), fn(!!clean())),
  });
}
