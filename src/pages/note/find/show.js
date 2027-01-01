// Drawing the matches and going to one. They are CSS highlights: the browser paints them over the text, and nothing is put
// in the note. So they can't get into what is typed, copied, undone or sent to others, and a thousand cost next to nothing.
import { keyboardInset } from '../../../keyboardInset';
import { reducedMotion } from '../../../motion';

const [ALL, NOW] = ['found', 'found-now'];
/** Browsers from before 2024 (Firefox: 2025) can't: there each match is flashed as it is gone to (finder.js). */
export const canPaint = typeof Highlight === 'function';

const put = (name, ranges) => {
  if (ranges.length) CSS.highlights.set(name, new Highlight(...ranges));
  else CSS.highlights.delete(name);
};
/** Marks these ranges as matches. (With Windows' contrast themes Chrome paints everything in one colour: the current alone.) */
export const paintAll = (ranges) => canPaint && put(ALL, matchMedia('(forced-colors: active)').matches ? [] : ranges);
/** Marks this one as the current match, over the others. */
export function paintNow(range) {
  if (!canPaint) return;
  put(NOW, range ? [range] : []);
  if (range) CSS.highlights.get(NOW).priority = 1;
}

/** The styles for that. Of the text only the current match's colour changes, and not in the Markdown field, whose text the
 *  paint lies under. */
export function paintSx({ palette }) {
  const dark = palette.mode === 'dark';
  return {
    [`::highlight(${ALL})`]: { backgroundColor: `rgba(255,179,0,${dark ? 0.3 : 0.35})` },
    [`::highlight(${NOW})`]: { backgroundColor: dark ? '#9a6c00' : '#ffb300' },
    [`:is(.wysiwyg, .cl-list) ::highlight(${NOW})`]: { backgroundColor: '#ffb300', color: '#1f1a00' },
    '@media (forced-colors: active)': { [`:is(html, .wysiwyg, .cl-list) ::highlight(${NOW})`]: { backgroundColor: 'Highlight', color: 'HighlightText' } },
  };
}

/** The place before the letter `at` of what an element shows: [text node, offset]. after: the place behind the one before it. */
export function placeIn(el, at, after) {
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node = texts.nextNode();
  while (node && (after ? at > node.length : at >= node.length)) {
    at -= node.length;
    node = texts.nextNode();
  }
  return node ? [node, at] : [el, 0];
}

/** The part from..to of what an element shows. */
export function rangeIn(el, from, to) {
  const range = new Range();
  range.setStart(...placeIn(el, from));
  range.setEnd(...placeIn(el, to, true));
  return range;
}

/** The bar of a reminder: once that rings while the note is open it lies over the top of the text (ReminderBar.jsx). */
export const reminder = () => document.querySelector('[role=main] [data-over-text]');
function under(bar) {
  const { bottom } = bar.getBoundingClientRect();
  const box = reminder();
  return box && getComputedStyle(box).position === 'sticky' ? bottom + 8 + box.offsetHeight : bottom;
}

/**
 * Scrolls to a range or an element, when it isn't well in sight between the bars above and the tools below, or the keyboard. From
 * far away it goes most of the way at once and only the rest is seen.
 */
export function bring(target, bar, scroller) {
  const el = target.startContainer?.parentElement || target;
  for (let p = el; p && p !== scroller; p = p.parentElement) {
    // A long line of code or a wide table scrolls by itself.
    if (p.scrollWidth <= p.clientWidth || !/auto|scroll/.test(getComputedStyle(p).overflowX)) continue;
    const box = p.getBoundingClientRect();
    const { left, right } = target.getBoundingClientRect();
    if (left < box.left + 24) p.scrollLeft += left - box.left - 24;
    else if (right > box.right - 24) p.scrollLeft += Math.min(right - box.right + 24, left - box.left - 24);
  }
  const tools = document.querySelector('[role=main] [role=toolbar]')?.getBoundingClientRect().top ?? Infinity;
  const top = under(bar);
  const height = Math.max(Math.min(innerHeight - keyboardInset(), tools) - top, 0);
  const rect = target.getBoundingClientRect();
  const room = Math.min(56, height / 6);
  if (rect.top >= top + room && rect.bottom <= top + height - room) return;
  const way = () => target.getBoundingClientRect().top - top - height * 0.3;
  if (reducedMotion()) return scroller.scrollBy({ top: way(), behavior: 'instant' });
  const far = Math.abs(way()) > height * 1.5;
  if (far) scroller.scrollBy({ top: way() - Math.sign(way()) * height * 0.6, behavior: 'instant' });
  const rest = { top: way(), behavior: 'smooth' };
  // (Both at once now and then left Firefox with half a page blank for a moment.)
  if (far) requestAnimationFrame(() => scroller.scrollBy(rest));
  else scroller.scrollBy(rest);
}
