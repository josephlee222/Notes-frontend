// A card that opens beside something on the page (a column's name, a row's number), and other parts the pages share.
import { animate, h, icon, isEscape } from './dom.js';
import { ui } from './notes-sdk.js';

let open = null;
/** Close the card that is open, if any. focus: false leaves the focus where it is. */
export const closePopover = (options) => open?.close(options);
export const popoverOpen = () => !!open;

/**
 * Open a card with these nodes under `anchor` (over it where there is more room). It closes with Escape, a press somewhere
 * else, or closePopover(); onClose then runs. The block's frame is only as tall as the page, so the page grows with the card.
 */
export function popover(anchor, nodes, { label, onClose } = {}) {
  closePopover({ focus: false });
  const card = h('div', { class: 'popover', role: 'dialog', 'aria-label': label, tabIndex: -1 }, nodes);
  document.body.append(card);
  const root = document.documentElement;
  const spot = () => {
    if (!anchor.isConnected) return close({ focus: false });
    const a = anchor.getBoundingClientRect();
    const top = a.bottom + scrollY + 4;
    const wide = document.body.clientWidth;
    const left = Math.max(4, Math.min(a.left + scrollX, wide - card.offsetWidth - 4));
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
    card.style.transformOrigin = `${a.left + a.width / 2 + scrollX - left}px 0`;
    root.style.minHeight = `${Math.ceil(top + card.offsetHeight + 10)}px`;
    return undefined;
  };
  function close({ focus = true } = {}) {
    if (open?.card !== card) return;
    open = null;
    removeEventListener('resize', spot);
    removeEventListener('pointerdown', outside, true);
    removeEventListener('blur', away);
    root.style.minHeight = '';
    card.inert = true;
    const gone = animate(card, [{ opacity: 1 }, { opacity: 0 }], { duration: 100, fill: 'forwards' });
    if (gone) gone.finished.then(() => card.remove(), () => card.remove());
    else card.remove();
    if (focus && anchor.isConnected) anchor.focus({ preventScroll: true });
    onClose?.();
  }
  const outside = (e) => !card.contains(e.target) && !anchor.contains(e.target) && close({ focus: false });
  // A press somewhere else in the app. (Not a list of the browser's own that opens over the page.)
  const away = () => setTimeout(() => !document.hasFocus() && document.activeElement?.tagName !== 'SELECT' && close({ focus: false }));
  card.addEventListener('keydown', (e) => {
    if (isEscape(e)) {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (e.target.tagName === 'SELECT') return;
      const all = [...card.querySelectorAll('button:not(:disabled), select')];
      const i = all.indexOf(document.activeElement);
      e.preventDefault();
      all.at((i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1)) % all.length)?.focus();
    } else if (e.key === 'Tab') {
      // Around in the card, as long as it is open.
      const all = [...card.querySelectorAll('button:not(:disabled), select')];
      const at = all.indexOf(document.activeElement);
      if (e.shiftKey ? at > 0 : at >= 0 && at < all.length - 1) return;
      e.preventDefault();
      all.at(e.shiftKey ? -1 : 0)?.focus();
    }
  });
  open = { card, close };
  spot();
  addEventListener('resize', spot);
  addEventListener('pointerdown', outside, true);
  addEventListener('blur', away);
  card.focus({ preventScroll: true });
  intoView(card);
  animate(card, [{ opacity: 0, transform: 'scale(0.92)' }, { opacity: 1, transform: 'none' }], { duration: 150 });
  return { card, close, spot };
}

/** Bring this into view. (The app is what scrolls, and in Safari it has to be asked to.) */
export function reveal(el) {
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  ui.reveal(el);
}
/** The same for what has just opened, once the app has made the frame as tall as the page. */
export const intoView = (el) => setTimeout(() => el.isConnected && reveal(el), 200);

/** A button: button('Add a row', { icon: 'add', onclick }). round: only its icon, with the label for whoever can't see it. */
export function button(label, { icon: name, round, class: cls = '', ...props } = {}) {
  return h('button', { type: 'button', class: `button ${round ? 'round ' : ''}${cls}`.trim(), ...(round ? { 'aria-label': label, title: label } : {}), ...props }, name && icon(name), !round && h('span', {}, label));
}
/** A list to pick from: options [[value, label]]. */
export function select(label, options, value, onPick) {
  return h(
    'span',
    { class: 'select' },
    h(
      'select',
      { 'aria-label': label, onchange: (e) => onPick(e.target.value) },
      options.map(([v, text]) => h('option', { value: v, selected: v === value }, text)),
    ),
  );
}
