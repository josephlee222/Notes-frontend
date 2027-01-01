// A card that opens under something, for what doesn't fit in a menu. In a code block the frame is only as tall as its page, so the page
// grows with the card.
import { ui } from '../notes-sdk.js';
import { el, giveBack, topmost } from './elements.js';
import { isEscape } from './keys.js';
import { animate, leave } from './motion.js';

let open = null;
/** Close the card that is open, if any. focus: false leaves the focus where it is. */
export const closePopover = (options) => open?.close(options);
export const popoverOpen = () => !!open;

/**
 * Open a card with these elements under `anchor`. It closes with Escape, a press somewhere else, or closePopover(); onClose then
 * runs. label: its name for screen readers. Gives { card, close(), spot() }; spot() puts it in its place again, after it changed size.
 */
export function popover(anchor, children, { label, onClose } = {}) {
  closePopover({ focus: false });
  const where = topmost();
  const inPage = where === document.body; // (a dialog neither grows with it nor may cut it off)
  const card = el('div', { class: 'popover', role: 'dialog', 'aria-label': label, tabindex: '-1', style: !inPage && { position: 'fixed' } }, children);
  where.append(card);
  const root = document.documentElement;
  const spot = () => {
    if (!anchor.isConnected) return close({ focus: false });
    const a = anchor.getBoundingClientRect();
    const [x, width] = inPage ? [scrollX, document.body.clientWidth] : [0, innerWidth];
    const left = Math.max(4, Math.min(a.left + x, width - card.offsetWidth - 4));
    const top = inPage ? a.bottom + scrollY + 4 : Math.max(4, Math.min(a.bottom + 4, innerHeight - card.offsetHeight - 4));
    Object.assign(card.style, { left: `${left}px`, top: `${top}px`, transformOrigin: `${a.left + a.width / 2 + x - left}px 0` });
    if (inPage) root.style.minHeight = `${Math.ceil(top + card.offsetHeight + 10)}px`;
    return undefined;
  };
  function close({ focus = true } = {}) {
    if (open?.card !== card) return;
    open = null;
    removeEventListener('resize', spot);
    removeEventListener('pointerdown', outside, true);
    removeEventListener('blur', away);
    root.style.minHeight = '';
    leave(card, { duration: 100 });
    if (focus) giveBack(anchor);
    onClose?.();
  }
  const outside = (e) => !card.contains(e.target) && !anchor.contains(e.target) && close({ focus: false });
  // A press somewhere else in the app. (Not a list of the browser's own that opens over the page.)
  const away = () => setTimeout(() => !document.hasFocus() && document.activeElement?.tagName !== 'SELECT' && close({ focus: false }));
  card.addEventListener('keydown', (e) => {
    if (isEscape(e)) {
      e.preventDefault();
      e.stopPropagation();
      return close();
    }
    // (Of round buttons to pick one from, Tab only goes to the one that is picked.)
    const all = [...card.querySelectorAll('a[href], :is(button, select, input, textarea):not(:disabled), [tabindex="0"]')].filter((n) => n.getClientRects().length && (n.type !== 'radio' || n.checked || !card.querySelector(`[name="${CSS.escape(n.name)}"]:checked`)));
    const i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!/^(BUTTON|DIV)$/.test(e.target.tagName)) return undefined; // (a field and a list have a use for them)
      e.preventDefault();
      return all.at((i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1)) % all.length)?.focus();
    }
    // Around in the card, as long as it is open.
    if (e.key !== 'Tab' || (e.shiftKey ? i > 0 : i >= 0 && i < all.length - 1)) return undefined;
    e.preventDefault();
    return all.at(e.shiftKey ? -1 : 0)?.focus();
  });
  open = { card, close };
  spot();
  addEventListener('resize', spot);
  addEventListener('pointerdown', outside, true);
  addEventListener('blur', away);
  card.focus({ preventScroll: true });
  setTimeout(() => card.isConnected && reveal(card), 200); // (once the app has made the frame as tall as the page)
  animate(card, [{ opacity: 0, transform: 'scale(0.92)' }, { opacity: 1, transform: 'none' }], { duration: 150 });
  return { card, close, spot };
}

/** Bring an element into view, right after a click or a key press. (In a code block the app is what scrolls, and in Safari it has to be
 *  asked to.) */
export function reveal(node) {
  node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  ui.reveal(node);
}
