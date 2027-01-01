// What the bubble at a link needs to know (LinkBubble.jsx): when to show, what to say of the address, and where to be.
import { isEnter, isEscape } from '../../keys';
import { keyboardInset } from '../../keyboardInset';
import { canOpen } from '../../markdown/addresses';
import { reducedMotion } from '../../motion';

const REST = 400; // ms the caret stays in a link before the arrow keys bring the bubble: it doesn't flash as they go by
const SETTLE = 60; // ms from a tap to the caret being there, where it tells nothing (it was there already)
const CARET_KEYS = /^(Arrow|Home$|End$|Page)/;

/**
 * Follows the caret in the rich editor: show(link) when it was put in one with a tap, a click or the arrow keys, and
 * show(null) when it leaves, on typing, with Escape and when the text loses the focus. The link is { from, to, href, id }:
 * the id stays while it is the same visit, also when someone else's typing moves it.
 * link(begin): the one at the caret (see WysiwygEditor); begin says which one was tapped, where two touch. open(href): for
 * Alt+Enter. now: whether to look at once, or the <a> that was tapped. keeps(): whether the focus is in the bubble.
 */
export function followLinks(editor, { link, show, open, now, keeps }) {
  const { view } = editor;
  let shown = null;
  let by = now ? 'tap' : null; // what moved the caret last; nothing that shows the bubble: null
  let touch = false;
  let down = false;
  const beginOf = (a) => (a?.nodeType && view.dom.contains(a) ? view.posAtDOM(a, 0) : undefined);
  let begin = beginOf(now); // of the link that was tapped
  let timer = 0;
  let id = 0;
  const hide = () => {
    clearTimeout(timer);
    if (shown) show((shown = null));
  };
  const look = (moved = true) => {
    clearTimeout(timer);
    const at = view.hasFocus() && link(begin);
    const { empty } = view.state.selection;
    // (A double click selects a word of the link: the bubble that came with the first one stays. On a touch screen the
    // system's own menu comes up there.)
    if (!at || (!empty && (touch || !shown))) return hide();
    const same = shown && (!moved || (shown.from === at.from && shown.to === at.to));
    if (same && at.from === shown.from && at.to === shown.to && at.href === shown.href) return undefined;
    return show((shown = { ...at, id: same ? shown.id : ++id }));
  };
  const onTransaction = ({ transaction: tr }) => {
    if (tr.docChanged) {
      if (tr.getMeta('fromMarkdown')) {
        if (shown) look(false);
        return;
      }
      by = null;
      hide();
    } else if (tr.selectionSet && !down) {
      if (by === 'tap') look();
      else {
        const at = shown && link(begin);
        if (!at || at.from !== shown.from) hide();
        clearTimeout(timer);
        if (by === 'keys') timer = setTimeout(look, REST);
      }
    }
  };
  const on = {
    pointerdown: (e) => {
      by = 'tap';
      touch = e.pointerType !== 'mouse';
      down = true;
      begin = beginOf(e.target.closest?.('a'));
    },
    click: (e) => {
      if (e.ctrlKey || e.metaKey) return hide(); // it opens the link (editor/plugins/links.js)
      clearTimeout(timer);
      timer = setTimeout(look, SETTLE);
      return undefined;
    },
    keydown: (e) => {
      if (CARET_KEYS.test(e.key)) {
        by = 'keys';
        begin = undefined;
      }
      const at = isEnter(e) && e.altKey && link(begin);
      if (!at && !(shown && isEscape(e))) return; // (Escape: only the bubble goes, the text keeps the focus)
      e.preventDefault();
      e.stopImmediatePropagation();
      hide();
      if (at) open(at.href);
    },
    // (Another window or tab in front: the text is still what has the focus.)
    blur: () => setTimeout(() => !view.isDestroyed && !view.hasFocus() && !keeps() && hide()),
  };
  const up = () => (down = false);
  editor.on('transaction', onTransaction);
  for (const type in on) view.dom.addEventListener(type, on[type], true);
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, up, true);
  if (now) look();
  return {
    hide,
    stop() {
      clearTimeout(timer);
      editor.off('transaction', onTransaction);
      for (const type in on) view.dom.removeEventListener(type, on[type], true);
      for (const type of ['pointerup', 'pointercancel']) window.removeEventListener(type, up, true);
    },
  };
}

// %E6%9D%B1%E4%BA%AC as 東京, but nothing that can't be seen or that turns the text around it.
const readable = (text) =>
  text.replace(/(?:%[\da-f]{2})+/gi, (codes) => {
    try {
      const letters = decodeURIComponent(codes);
      return /^[\p{L}\p{M}\p{N}]+$/u.test(letters) ? letters : codes;
    } catch {
      return codes;
    }
  });

const parse = (href) => {
  try {
    return new URL(href, window.location.origin);
  } catch {
    return null;
  }
};

/** A link's address to show: { site, rest }. The site says where it leads, whatever is before an @ or after a /. */
export function shownAddress(href) {
  const url = canOpen(href) && parse(href);
  if (!url) return { site: '', rest: href };
  if (!/^http/.test(url.protocol)) return { site: readable(url.pathname), rest: '' };
  // (日本語.jp is xn--wgv71a119e.jp to the browser.)
  const typed = /^https?:\/\/([\p{L}\p{N}.-]+)/iu.exec(href)?.[1];
  const host = typed && parse(`https://${typed}`)?.hostname === url.hostname ? typed.toLowerCase() : url.hostname;
  const rest = readable(url.pathname + url.search + url.hash);
  return { site: host.replace(/^www\.(?=.+\.)/, '') + (url.port && `:${url.port}`), rest: rest === '/' ? '' : rest };
}

/** What Copy puts on the clipboard: a mail address or a phone number by itself, and the whole address of a page of this app. */
export const copiedAddress = (href) => (/^(?:mailto|tel):/i.test(href) ? shownAddress(href).site : /^[/#]/.test(href) ? parse(href)?.href || href : href);

/** The id of the note in this app that a link leads to, or undefined. */
export function noteIdIn(href) {
  const url = canOpen(href) && parse(href);
  return url && url.origin === window.location.origin ? /^\/note\/([\w-]+)\/?$/.exec(url.pathname)?.[1] : undefined;
}

const GAP = 8;
const TOOLBAR = 72; // the same room that the editor leaves for it (scrollMargin in WysiwygEditor)
const OUT = 12; // px that it may reach past the text at each side, into the margin of the page

/** Whether the title bar, the bar at the bottom or a phone's keyboard is over an element, or it is off the screen. */
function isCovered(el) {
  const { left, right, top, bottom } = el.getBoundingClientRect();
  return bottom > window.innerHeight - keyboardInset() || [top + 1, bottom - 1].some((y) => !el.contains(document.elementFromPoint((left + right) / 2, y)));
}

/**
 * Puts `box` over the link, or under it where there is no room. (Over it: a finger is on the text below, and so is the
 * handle that Android shows at the caret.) It lies in the page beside the text, so it scrolls along by itself.
 * scroller: what to scroll when a keyboard has left no room for it on either side (left out: stay). Returns the point
 * that it grows from.
 */
export function place(box, view, { from, to }, scroller) {
  const range = document.createRange();
  const [a, b] = [view.domAtPos(from, 1), view.domAtPos(to, -1)];
  range.setStart(a.node, a.offset);
  range.setEnd(b.node, b.offset);
  const lines = [...range.getClientRects()].filter((r) => r.width);
  if (!lines.length) return 'bottom';
  const page = box.offsetParent.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = box;
  const put = (over) => {
    const line = lines.at(over ? 0 : -1);
    const middle = (line.left + line.right) / 2 - page.left;
    const left = Math.round(Math.max(-OUT, Math.min(middle - width / 2, page.width + OUT - width)));
    box.style.left = `${left}px`;
    box.style.top = `${Math.round((over ? line.top - GAP - height : line.bottom + GAP) - page.top)}px`;
    return `${Math.round(middle - left)}px ${over ? 'bottom' : 'top'}`;
  };
  const over = put(true);
  if (!isCovered(box)) return over;
  const under = put(false);
  if (!isCovered(box)) return under;
  put(true);
  if (!scroller || lines[0].bottom < 0 || lines[0].top > window.innerHeight) return over;
  const { left, right, top } = box.getBoundingClientRect();
  const bar = document.elementFromPoint((left + right) / 2, Math.max(top, 0) + 1)?.closest('header');
  const low = lines[0].bottom - (window.innerHeight - keyboardInset() - TOOLBAR);
  const by = low > 0 ? low : bar ? top - GAP / 2 - bar.getBoundingClientRect().bottom : 0;
  if (by) scroller.scrollBy({ top: by, behavior: reducedMotion() ? 'auto' : 'smooth' });
  return over;
}
