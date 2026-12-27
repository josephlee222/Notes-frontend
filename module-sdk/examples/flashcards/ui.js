// Menus, dialogs and the message at the bottom, drawn like the app's own (after those of the Kanban example). A menu
// opens beside what was clicked, or as a sheet from the bottom on narrow screens.
import { animate, el, icon, isEscape } from './dom.js';
import { bar as appBar } from './notes-sdk.js';
import { t } from './words.js';

// ---- Menus -----------------------------------------------------------------------------------------------------------

let menu = null;
export const closeMenu = (options) => menu?.close(options);

/** Open a menu of items [{ label, icon?, hint?, checked?, danger?, disabled?, onPick }] or { divider: true }, beside the
 *  element it belongs to. Empty places in the list are left out. */
export function openMenu(anchor, items, { label } = {}) {
  menu?.close({ focus: false });
  const sheet = innerWidth < 600;
  const scrim = el('div', { class: `scrim${sheet ? ' dim' : ''}` });
  const row = (item) =>
    item.divider
      ? el('hr')
      : el(
          'button',
          {
            type: 'button',
            role: item.checked == null ? 'menuitem' : 'menuitemradio',
            'aria-checked': item.checked == null ? null : String(item.checked),
            disabled: item.disabled,
            class: item.danger ? 'danger' : '',
            onclick: () => (close(), item.onPick()),
          },
          item.icon && icon(item.icon),
          el('span', { class: 'label' }, item.label),
          item.hint && el('span', { class: 'hint' }, item.hint),
          item.checked && icon('check'),
        );
  const root = el('div', { class: `menu${sheet ? ' sheet' : ''}`, role: 'menu', 'aria-label': label || '' }, sheet && label && el('p', { class: 'title' }, label), items.filter(Boolean).map(row));
  const rows = () => [...root.querySelectorAll('button:not(:disabled)')];
  function place() {
    if (sheet) return;
    const { width, height } = root.getBoundingClientRect();
    const a = anchor.getBoundingClientRect();
    // Under the button, lined up with the side of it that has room; above it when there is none below.
    const left = a.left + width <= innerWidth - 8 ? a.left : a.right - width;
    const below = a.bottom + 4 + height <= innerHeight - 8;
    const top = below ? a.bottom + 4 : Math.max(8, Math.min(a.top - 4 - height, innerHeight - 8 - height));
    Object.assign(root.style, { left: `${Math.max(8, Math.min(left, innerWidth - 8 - width))}px`, top: `${top}px`, transformOrigin: `${left === a.left ? 'left' : 'right'} ${below ? 'top' : 'bottom'}` });
  }
  function close({ focus = true } = {}) {
    if (menu?.root !== root) return;
    menu = null;
    uncover();
    removeEventListener('resize', place);
    anchor.setAttribute('aria-expanded', 'false');
    scrim.style.pointerEvents = 'none';
    root.inert = true;
    const gone = [
      animate(root, sheet ? [{ transform: 'none' }, { transform: 'translateY(100%)' }] : [{ opacity: 1 }, { opacity: 0 }], { duration: sheet ? 200 : 100, fill: 'forwards' }),
      animate(scrim, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }),
    ];
    Promise.allSettled(gone.map((a) => a?.finished)).then(() => (root.remove(), scrim.remove()));
    if (focus && anchor.isConnected) anchor.focus({ preventScroll: true });
  }
  root.addEventListener('keydown', (e) => {
    const all = rows();
    const i = all.indexOf(document.activeElement);
    const go = { ArrowDown: (i + 1) % all.length, ArrowUp: (i - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key];
    e.stopPropagation();
    if (go != null) all[go]?.focus();
    else if (isEscape(e) || e.key === 'Tab') close();
    else return;
    e.preventDefault();
  });
  scrim.addEventListener('pointerdown', (e) => e.preventDefault());
  scrim.addEventListener('click', () => close());
  addEventListener('resize', place);
  anchor.setAttribute('aria-expanded', 'true');
  menu = { root, close };
  const uncover = appBar.cover(sheet ? 'dim' : 'clear', () => close());
  document.body.append(scrim, root);
  place();
  (rows().find((r) => r.getAttribute('aria-checked') === 'true') || rows()[0])?.focus({ preventScroll: true });
  animate(root, sheet ? [{ transform: 'translateY(100%)' }, { transform: 'none' }] : [{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: sheet ? 250 : 150 });
  if (sheet) animate(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
}

// ---- Dialogs ---------------------------------------------------------------------------------------------------------

/**
 * A dialog. body: elements; actions: [{ label, value, primary? }]. Resolves with the picked action's value (value() if it
 * is a function; undefined keeps the dialog open), or null when it is dismissed. `made(finish)` gets the function that
 * ends it with a value. Enter in a one-line field picks the primary action, Ctrl+Enter in any.
 */
export function dialog({ title, body, actions, made, wide = false }) {
  return new Promise((resolve) => {
    const before = document.activeElement;
    let over = false;
    const finish = (value) => {
      if (over || value === undefined) return;
      over = true;
      uncover();
      const end = () => {
        root.close();
        root.remove();
        // (Browsers give the focus back themselves, but the element may have been drawn anew since.)
        const key = before?.dataset?.key;
        if (!before?.isConnected && key) document.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
      };
      const gone = animate(root, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' });
      if (gone) gone.finished.then(end, end);
      else end();
      resolve(value);
    };
    const take = (a) => finish(typeof a.value === 'function' ? a.value() : a.value);
    const primary = actions.find((a) => a.primary);
    const buttons = actions.map((a) => el('button', { type: a.primary ? 'submit' : 'button', class: `button ${a.primary ? 'tonal' : 'text'}`, onclick: a.primary ? null : () => take(a) }, a.label));
    const form = el('form', { novalidate: true, onsubmit: (e) => (e.preventDefault(), take(primary)) }, el('h2', { id: 'dialog-title' }, title), el('div', { class: 'dialog-body' }, body), el('div', { class: 'dialog-actions' }, buttons));
    const root = el('dialog', { 'aria-labelledby': 'dialog-title', class: wide ? 'wide' : '' }, form);
    root.addEventListener('cancel', (e) => (e.preventDefault(), finish(null)));
    root.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || !primary) return;
      e.preventDefault();
      take(primary);
    });
    // A click beside it closes it: not a press on its scrollbar, nor one that began inside, selecting text say. (And not
    // the press itself, or what is under the dialog would get the click.)
    let down = false;
    const beside = (e) => {
      const box = root.getBoundingClientRect();
      return e.target === root && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom);
    };
    root.addEventListener('pointerdown', (e) => (down = beside(e)));
    root.addEventListener('click', (e) => down && beside(e) && finish(null));
    document.body.append(root);
    const uncover = appBar.cover('dim', () => finish(null));
    made?.(finish);
    root.showModal();
    (root.querySelector('[data-focus]') || root.querySelector('input:checked, select') || buttons.at(-1)).focus({ preventScroll: true });
    animate(root, [{ opacity: 0, transform: 'scale(0.95)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
  });
}

/** A labelled list to pick from: options [[value, label]]. */
export function select(label, options, value, onPick, { hint, key } = {}) {
  const input = el(
    'select',
    { onchange: () => onPick(options[input.selectedIndex][0]), 'aria-label': label, 'data-key': key },
    options.map(([v, text], i) => el('option', { value: String(i), selected: v === value }, text)),
  );
  return el('div', { class: 'setting' }, el('div', { class: 'setting-text' }, el('span', null, label), hint && el('small', null, hint)), el('span', { class: 'select' }, input, icon('down')));
}

/** Round buttons to pick one from: options [[value, label, hint?]]. */
export function choose(label, name, options, value, onPick) {
  return el(
    'fieldset',
    { class: 'options' },
    el('legend', null, label),
    options.map(([v, text, hint]) =>
      el('label', null, el('input', { type: 'radio', name, checked: v === value, onchange: () => onPick(v) }), el('span', null, text, hint && el('small', null, hint))),
    ),
  );
}

// ---- The message at the bottom ---------------------------------------------------------------------------------------

let bar = null;
let timer = 0;
/** Say something for a moment, with a way to undo it. */
export function snack(text, onUndo) {
  hideSnack();
  const undo = async () => {
    hideSnack();
    await onUndo();
  };
  const mine = (bar = el('div', { class: 'snack', role: 'status' }, el('span', null, text), onUndo && el('button', { type: 'button', onclick: undo }, t('Undo'))));
  document.body.append(bar);
  animate(bar, [{ opacity: 0, transform: 'translate(-50%, 16px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 200 });
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(() => bar === mine && hideSnack(), onUndo ? 7000 : 4000);
  };
  // Stays while it is pointed at or has the focus.
  mine.addEventListener('pointerenter', () => clearTimeout(timer));
  mine.addEventListener('focusin', () => clearTimeout(timer));
  mine.addEventListener('pointerleave', wait);
  mine.addEventListener('focusout', wait);
  wait();
}
export function hideSnack() {
  if (!bar) return;
  clearTimeout(timer);
  const old = bar;
  bar = null;
  old.inert = true;
  const gone = animate(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' });
  if (gone) gone.finished.then(() => old.remove(), () => old.remove());
  else old.remove();
}
