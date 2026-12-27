// Menus, dialogs and the message at the bottom, drawn like the app's own. A menu opens beside what was clicked, or as
// a sheet from the bottom on narrow screens.
import { animate, h, icon, isEnter, isEscape } from './dom.js';
import { t } from './i18n.js';
import { bar as appBar } from './notes-sdk.js';

// ---- Menus -----------------------------------------------------------------------------------------------------------

let menu = null;
export const menuOpen = () => !!menu;
export const closeMenu = (options) => menu?.close(options);

/**
 * Open a menu. items: an array, or a function that gives one (called again after a pick with `stay`), of
 *   { label, icon?, hint?, checked?, danger?, disabled?, onPick?, stay?, menu? }   menu: the items of a menu inside it
 *   { swatches: [{ label, color, checked }], onPick(swatch) }, { heading }, { divider: true }
 * anchor: the element it belongs to; point: { x, y } to open at instead (a right click).
 */
export function openMenu(anchor, items, { label, point } = {}) {
  menu?.close({ focus: false });
  const before = anchor || document.activeElement;
  const sheet = innerWidth < 600;
  const path = [{ items, label }];
  const root = h('div', { class: `menu${sheet ? ' sheet' : ''}`, role: 'menu' });
  const scrim = h('div', { class: `scrim${sheet ? ' dim' : ''}` });
  const back = () => {
    path.pop();
    draw(-1);
  };
  const rows = () => [...root.querySelectorAll('[role^="menuitem"]:not(:disabled)')];

  const pick = (item, el) => {
    if (item.menu) {
      path.push({ items: item.menu, label: item.label });
      draw(1);
      return;
    }
    if (item.stay) {
      item.onPick();
      const i = rows().indexOf(el);
      draw();
      rows()[i]?.focus();
      return;
    }
    close();
    item.onPick?.();
  };
  const row = (item) => {
    if (item.divider) return h('hr');
    if (item.heading) return h('p', { class: 'heading' }, item.heading);
    if (item.swatches) {
      return h(
        'div',
        { class: 'swatches', role: 'group', 'aria-label': item.label },
        item.swatches.map((s) =>
          h(
            'button',
            { type: 'button', class: 'swatch', role: 'menuitemradio', 'aria-checked': String(!!s.checked), 'aria-label': s.label, title: s.label, 'data-color': s.color || 'none', onclick: (e) => pick({ ...item, onPick: () => item.onPick(s) }, e.currentTarget) },
            s.checked && icon('check'),
          ),
        ),
      );
    }
    const choice = item.checked != null;
    return h(
      'button',
      {
        type: 'button',
        role: choice ? 'menuitemcheckbox' : 'menuitem',
        'aria-checked': choice ? String(item.checked) : null,
        'aria-haspopup': item.menu ? 'menu' : null,
        disabled: item.disabled,
        class: item.danger ? 'danger' : null,
        onclick: (e) => pick(item, e.currentTarget),
      },
      item.dot !== undefined ? h('span', { class: 'dot', 'data-color': item.dot || 'none' }) : item.icon ? icon(item.icon) : choice ? h('span', { class: 'icon' }) : null,
      h('span', { class: 'label' }, item.label),
      item.hint && h('span', { class: 'hint' }, item.hint),
      item.checked ? icon('check', 'end') : item.menu ? icon('next', 'end') : null,
    );
  };
  function draw(way = 0) {
    const top = path.at(-1);
    const list = (typeof top.items === 'function' ? top.items() : top.items).filter(Boolean);
    root.setAttribute('aria-label', top.label || '');
    root.replaceChildren(
      ...(path.length > 1 ? [h('button', { type: 'button', role: 'menuitem', class: 'back', onclick: back }, icon('back'), h('span', { class: 'label' }, top.label))] : sheet && label ? [h('p', { class: 'title' }, label)] : []),
      ...list.map(row),
    );
    if (way) {
      (rows()[way > 0 ? 1 : 0] || rows()[0])?.focus();
      animate(root, [{ opacity: 0.4 }, { opacity: 1 }], { duration: 120 });
    }
    place();
  }
  function place() {
    if (sheet) return;
    root.style.maxHeight = `${innerHeight - 16}px`;
    const { width, height } = root.getBoundingClientRect();
    const a = point ? { left: point.x, right: point.x, top: point.y, bottom: point.y } : anchor.getBoundingClientRect();
    // Under the button, lined up with the side of it that has room; above it when there is none below.
    const left = a.left + width <= innerWidth - 8 ? a.left : a.right - width;
    const below = a.bottom + 4 + height <= innerHeight - 8;
    const top = below ? a.bottom + (point ? 0 : 4) : Math.max(8, Math.min(a.top - 4 - height, innerHeight - 8 - height));
    Object.assign(root.style, { left: `${Math.max(8, Math.min(left, innerWidth - 8 - width))}px`, top: `${top < 8 ? 8 : top}px`, transformOrigin: `${left === a.left ? 'left' : 'right'} ${below ? 'top' : 'bottom'}` });
  }
  function close({ focus = true } = {}) {
    if (!menu) return;
    menu = null;
    uncover();
    removeEventListener('resize', place);
    anchor?.setAttribute?.('aria-expanded', 'false');
    scrim.style.pointerEvents = 'none';
    root.inert = true;
    const gone = [animate(root, sheet ? [{ transform: 'none' }, { transform: 'translateY(100%)' }] : [{ opacity: 1 }, { opacity: 0 }], { duration: sheet ? 200 : 100, fill: 'forwards' }), animate(scrim, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' })];
    Promise.allSettled(gone.map((a) => a?.finished)).then(() => (root.remove(), scrim.remove()));
    if (focus && before?.isConnected) before.focus?.({ preventScroll: true });
  }
  root.addEventListener('keydown', (e) => {
    const all = rows();
    const i = all.indexOf(document.activeElement);
    const go = { ArrowDown: (i + 1) % all.length, ArrowUp: (i - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key];
    if (go != null) all[go]?.focus();
    else if (e.key === 'ArrowRight' && all[i]?.getAttribute('aria-haspopup')) all[i].click();
    else if (e.key === 'ArrowRight' && all[i]?.classList.contains('swatch')) all[i + 1]?.focus();
    else if (e.key === 'ArrowLeft' && all[i]?.classList.contains('swatch')) all[i - 1]?.focus();
    else if (e.key === 'ArrowLeft' && path.length > 1) back();
    else if (isEscape(e) || e.key === 'Tab') close();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  scrim.addEventListener('pointerdown', (e) => e.preventDefault());
  scrim.addEventListener('click', () => close());
  scrim.addEventListener('contextmenu', (e) => (e.preventDefault(), close()));
  addEventListener('resize', place); // (the keyboard of a phone goes when a menu opens)
  menu = { close };
  const uncover = appBar.cover(sheet ? 'dim' : 'clear', () => close());
  anchor?.setAttribute?.('aria-expanded', 'true');
  document.body.append(scrim, root);
  draw();
  rows()[0]?.focus({ preventScroll: true });
  animate(root, sheet ? [{ transform: 'translateY(100%)' }, { transform: 'none' }] : [{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: sheet ? 250 : 150 });
  if (sheet) animate(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
}

// ---- Dialogs ---------------------------------------------------------------------------------------------------------

/**
 * A dialog. body: elements; actions: [{ label, value, primary?, danger?, start? }]. Resolves with the picked action's
 * value (value() if it is a function), or null when it is dismissed. Enter in a field picks the primary one, unless
 * its value() is undefined: then the dialog stays. Give `ready` the function that turns the primary button on and off.
 */
export function dialog({ title, body = [], actions, ready }) {
  return new Promise((resolve) => {
    let over = false;
    const finish = (value) => {
      if (over || value === undefined) return;
      over = true;
      uncover();
      const gone = animate(root, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' });
      const end = () => (root.close(), root.remove());
      if (gone) gone.finished.then(end, end);
      else end();
      resolve(value);
    };
    const take = (a) => finish(typeof a.value === 'function' ? a.value() : a.value);
    const primary = actions.find((a) => a.primary);
    const buttons = actions.map((a) => h('button', { type: a.primary ? 'submit' : 'button', class: ['text', a.primary && 'primary', a.danger && 'danger', a.start && 'start'].filter(Boolean).join(' '), onclick: a.primary ? null : () => take(a) }, a.label));
    const form = h('form', { novalidate: true, onsubmit: (e) => (e.preventDefault(), take(primary)) }, h('h2', { id: 'dialog-title' }, title), h('div', { class: 'body' }, body), h('div', { class: 'actions' }, buttons));
    const root = h('dialog', { 'aria-labelledby': 'dialog-title' }, form);
    root.addEventListener('cancel', (e) => (e.preventDefault(), finish(null)));
    root.addEventListener('keydown', (e) => e.stopPropagation());
    root.addEventListener('pointerdown', (e) => e.target === root && finish(null));
    document.body.append(root);
    root.showModal();
    const uncover = appBar.cover('dim', () => finish(null));
    ready?.((on) => (buttons[actions.indexOf(primary)].disabled = !on));
    root.querySelector('[data-focus]')?.focus();
    root.querySelector('input[data-focus]')?.select?.();
    animate(root, [{ opacity: 0, transform: 'scale(0.95)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
  });
}

export const confirm = ({ title, text, ok, danger }) =>
  dialog({ title, body: [h('p', {}, text)], actions: [{ label: t('Cancel'), value: null }, { label: ok, value: true, primary: true, danger }] });

/** A labelled text field; read(): its value, check(value): what is wrong with it, or ''. */
export function field({ label, value = '', hint = '', check = () => '', onInput, ...props }) {
  const note = h('span', { class: 'note' }, hint);
  const input = h('input', { type: 'text', value, autocomplete: 'off', 'aria-describedby': 'field-note', ...props });
  note.id = 'field-note';
  const wrong = () => check(input.value);
  const show = () => {
    const w = input.value ? wrong() : '';
    note.textContent = w.trim() || hint;
    note.classList.toggle('wrong', !!w.trim());
    input.setAttribute('aria-invalid', String(!!w));
    onInput?.(!wrong(), input);
  };
  input.addEventListener('input', show);
  return { el: h('label', { class: 'field' }, h('span', { class: 'name' }, label), input, note), input, show, read: () => (wrong() ? undefined : input.value) };
}

/** A name for a board or a column. taken: names that are in use. */
export function askName({ title, label = t('Name'), value = '', ok, taken = [], hint = '', clean }) {
  let on = () => {};
  const f = field({
    label,
    value,
    hint,
    maxLength: 30,
    'data-focus': true,
    check: (v) => (!clean(v) ? ' ' : clean(v) !== value && taken.some((x) => x.toLowerCase() === clean(v).toLowerCase()) ? t('There is one with this name already') : ''),
    onInput: (fine) => on(fine),
  });
  return dialog({
    title,
    body: [f.el],
    actions: [{ label: t('Cancel'), value: null }, { label: ok, primary: true, value: () => (f.read() === undefined ? undefined : clean(f.input.value)) }],
    ready: (fn) => ((on = fn), fn(!!value)),
  });
}

/** Round buttons to pick one from: options [{ value, label, hint?, dot? }]. */
export function choices(name, options, value) {
  const el = h(
    'div',
    { class: 'choices', role: 'radiogroup', 'aria-label': name },
    options.map((o) => h('label', {}, h('input', { type: 'radio', name, value: o.value, checked: o.value === value }), h('span', { class: 'label' }, o.label, o.hint && h('small', {}, o.hint)))),
  );
  return { el, read: () => el.querySelector('input:checked')?.value };
}

// ---- The message at the bottom ---------------------------------------------------------------------------------------

let bar = null;
let timer = 0;
/** Say something for a moment (or until it is said otherwise, with `keep`), with one thing to do about it. quiet: not
 *  over something that was just said. Gives a function that takes it away if it is still there. */
export function snack(text, { action, onAction, keep = false, quiet = false } = {}) {
  if (quiet && bar) return;
  hideSnack();
  if (!text) return;
  const mine = (bar = h('div', { class: 'snack', role: 'status' }, h('span', {}, text), action && h('button', { type: 'button', onclick: () => (hideSnack(), onAction()) }, action)));
  bar.dataset.keep = keep ? '1' : '';
  document.body.append(bar);
  animate(bar, [{ opacity: 0, transform: 'translate(-50%, 16px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 200 });
  const wait = () => {
    clearTimeout(timer);
    if (!keep) timer = setTimeout(() => bar === mine && hideSnack(), action ? 7000 : 4000);
  };
  // Stays while it is pointed at or has the focus.
  mine.addEventListener('pointerenter', () => clearTimeout(timer));
  mine.addEventListener('focusin', () => clearTimeout(timer));
  mine.addEventListener('pointerleave', wait);
  mine.addEventListener('focusout', wait);
  wait();
  return () => bar === mine && hideSnack();
}
/** Take the message away; only one that stays with `kept`. */
export function hideSnack(kept) {
  if (!bar || (kept && !bar.dataset.keep)) return;
  clearTimeout(timer);
  const old = bar;
  bar = null;
  const gone = animate(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' });
  if (gone) gone.finished.then(() => old.remove(), () => old.remove());
  else old.remove();
}

/** Enter submits what is typed and Escape drops it, wherever text is typed on the board itself. */
export const onKeys = (node, { enter, escape }) =>
  node.addEventListener('keydown', (e) => {
    if (enter && isEnter(e) && !e.shiftKey) enter(e);
    else if (escape && isEscape(e)) escape(e);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
