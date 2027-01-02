// Menus, drawn like the app's own. One opens beside what was pressed, or as a sheet from the bottom where the screen is narrow.
import NEXT from 'notes-kit/icons/ChevronRight';
import BACK from 'notes-kit/icons/ArrowBack';
import CHECK from 'notes-kit/icons/Check';
import { bar } from '../notes-sdk.js';
import { el, giveBack, icon, topmost } from './elements.js';
import { isEscape } from './keys.js';
import { animate, leave } from './motion.js';

let menu = null;
export const menuOpen = () => !!menu;
/** focus: false leaves the focus where it is, instead of giving it back. */
export const closeMenu = (options) => menu?.close(options);

/**
 * Open a menu: openMenu(button, [{ label: t('Edit'), icon: EDIT, onPick: edit }], { label: t('Card') }). Its items are those of the app
 * bar's menus (bar.set in the SDK), or a function that gives them, which is asked again after a pick with `stay`:
 *   { label, onPick, icon?, hint?, checked?, danger?, disabled?, stay? }   icon: an outline, or an element of your own
 *   { heading }, { divider: true }, and those that are null or false are left out. Here also
 *   { label, menu: items }   a menu inside this one
 *   { custom: (pick) => element }   a row of your own: pick(fn) closes the menu and runs fn
 * anchor: the element it belongs to; point: { x, y } to open at instead (a right click). label: its title on a phone, and its name for
 * screen readers. still: says whether what the menu is about is still there, asked when something is picked: if not, the menu only closes.
 */
export function openMenu(anchor, items, { label = '', point, still = () => true } = {}) {
  menu?.close({ focus: false });
  const before = anchor || document.activeElement;
  const sheet = innerWidth < 600;
  const path = [{ items, label }];
  // (It can have the focus itself: with nothing to pick in it, or after a click on a heading, the keys would go to the page.)
  const root = el('div', { class: `menu${sheet ? ' sheet' : ''}`, role: 'menu', tabindex: '-1' });
  const scrim = el('div', { class: `scrim${sheet ? ' dim' : ''}` });
  const rows = () => [...root.querySelectorAll('[role^="menuitem"]:not(:disabled)')];
  const back = () => {
    const { from } = path.pop();
    draw(-1);
    rows()[from]?.focus();
  };
  const pick = (item, node) => {
    if (item.menu) {
      path.push({ items: item.menu, label: item.label, from: rows().indexOf(node) });
      return draw(1);
    }
    if (item.stay) {
      item.onPick?.();
      const i = rows().indexOf(node);
      draw();
      return (rows()[i] || rows().at(-1) || root).focus();
    }
    close();
    return still() && item.onPick?.();
  };
  const row = (item, inset) => {
    if (item.divider) return el('hr');
    if (item.heading) return el('p', { class: 'heading' }, item.heading);
    if (item.custom) return item.custom((fn) => pick({ onPick: fn }));
    const choice = item.checked != null;
    return el(
      'button',
      {
        type: 'button',
        role: choice ? 'menuitemcheckbox' : 'menuitem',
        'aria-checked': choice ? String(!!item.checked) : null,
        'aria-haspopup': item.menu ? 'menu' : null,
        disabled: item.disabled,
        class: item.danger ? 'danger' : null,
        onclick: (e) => pick(item, e.currentTarget),
      },
      typeof item.icon === 'string' ? icon(item.icon) : item.icon || (inset && el('span', { class: 'icon' })),
      el('span', { class: 'label' }, item.label),
      item.hint && el('span', { class: 'hint' }, item.hint),
      item.checked ? icon(CHECK, 'end') : item.menu && icon(NEXT, 'end'),
    );
  };
  function draw(way = 0) {
    const top = path.at(-1);
    const list = (typeof top.items === 'function' ? top.items() : top.items).filter(Boolean);
    const inset = list.some((item) => item.icon); // (the words of all start at one line)
    root.setAttribute('aria-label', top.label);
    root.replaceChildren(
      ...(path.length > 1
        ? [el('button', { type: 'button', role: 'menuitem', class: 'back', onclick: back }, icon(BACK), el('span', { class: 'label' }, top.label))]
        : sheet && label
          ? [el('p', { class: 'title' }, label)]
          : []),
      ...list.map((item) => row(item, inset)),
    );
    if (way) {
      (rows()[way > 0 ? 1 : 0] || rows()[0])?.focus();
      animate(root, [{ opacity: 0.4 }, { opacity: 1 }], { duration: 120 });
    }
    spot();
  }
  let a = point && { left: point.x, right: point.x, top: point.y, bottom: point.y };
  function spot() {
    if (sheet) return;
    const { offsetWidth: width, offsetHeight: height } = root; // (not its box, which is smaller while it opens)
    if (!point && anchor.isConnected) a = anchor.getBoundingClientRect(); // (what it belongs to may have been drawn anew: then it stays where it is)
    // Under the button, lined up with the side of it that has room; above it when there is none below.
    const left = a.left + width <= innerWidth - 8 ? a.left : a.right - width;
    const below = a.bottom + 4 + height <= innerHeight - 8;
    const top = below ? a.bottom + (point ? 0 : 4) : Math.min(a.top - 4 - height, innerHeight - 8 - height);
    Object.assign(root.style, {
      left: `${Math.max(8, Math.min(left, innerWidth - 8 - width))}px`,
      top: `${Math.max(8, top)}px`,
      transformOrigin: `${left === a.left ? 'left' : 'right'} ${below ? 'top' : 'bottom'}`,
    });
  }
  function close({ focus = true } = {}) {
    if (menu?.root !== root) return;
    menu = null;
    uncover();
    removeEventListener('resize', spot);
    anchor?.setAttribute('aria-expanded', 'false');
    scrim.style.pointerEvents = 'none';
    leave(root, sheet ? { frames: [{ transform: 'none' }, { transform: 'translateY(100%)' }], duration: 200 } : { duration: 100 });
    leave(scrim, { duration: 150 });
    if (focus) giveBack(before);
  }
  root.addEventListener('keydown', (e) => {
    const all = rows();
    const i = all.indexOf(document.activeElement);
    const go = { ArrowDown: (i + 1) % all.length, ArrowUp: (i > 0 ? i : all.length) - 1, Home: 0, End: all.length - 1 }[e.key];
    e.stopPropagation();
    if (go != null) all[go]?.focus();
    else if (e.key === 'ArrowRight' && all[i]?.getAttribute('aria-haspopup')) all[i].click();
    else if (e.key === 'ArrowLeft' && path.length > 1) back();
    else if (isEscape(e) || e.key === 'Tab') close();
    else return;
    e.preventDefault();
  });
  scrim.addEventListener('pointerdown', (e) => e.preventDefault());
  scrim.addEventListener('click', () => close());
  scrim.addEventListener('contextmenu', (e) => (e.preventDefault(), close()));
  // (The browser's has Paste for a field, and "Save link as".)
  root.addEventListener('contextmenu', (e) => e.target.closest('input, textarea, [contenteditable]:not([contenteditable="false"]), a[href]') || e.preventDefault());
  // (The page stays where it is, or the menu would no longer be beside what it belongs to.)
  const wheel = (e) => {
    const { scrollTop: y, clientHeight, scrollHeight } = e.currentTarget;
    const scrolls = Math.abs(e.deltaX) <= Math.abs(e.deltaY) && (e.deltaY < 0 ? y > 0 : y + clientHeight < scrollHeight - 1);
    if (!scrolls && !e.ctrlKey) e.preventDefault(); // (with Ctrl it makes the page larger)
  };
  for (const node of [scrim, root]) node.addEventListener('wheel', wheel, { passive: false });
  addEventListener('resize', spot); // (the keyboard of a phone goes when a menu opens)
  menu = { root, close };
  const uncover = bar.cover(sheet ? 'dim' : 'clear', () => close());
  anchor?.setAttribute('aria-expanded', 'true');
  topmost().append(scrim, root);
  draw();
  // (A list to pick from begins at what is picked, any other menu at its first row, whatever is ticked further down.)
  const [top] = rows();
  const first = (top?.hasAttribute('aria-checked') && rows().find((r) => r.getAttribute('aria-checked') === 'true')) || top;
  (first || root).focus({ preventScroll: true });
  if (first) root.scrollTop = first.offsetTop + first.offsetHeight + 8 - root.clientHeight; // (it may be below the edge of a long one)
  animate(root, sheet ? [{ transform: 'translateY(100%)' }, { transform: 'none' }] : [{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: sheet ? 250 : 150 });
  if (sheet) animate(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
}
