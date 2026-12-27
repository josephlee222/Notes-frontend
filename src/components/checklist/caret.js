// Where a tap on an item's formatted text puts the caret in its Markdown.
import { edits } from '../../merge';

/** The place in an item's text (Markdown) for a place in what is shown of it: "**milk** and eggs" shows as "milk and eggs". */
export function placeIn(text, shown, at) {
  if (at >= shown.length) return text.length;
  let s = 0; // as far as this in what is shown
  let t = 0; // is as far as this in the text
  for (const [start, end, put] of edits(text, shown).reverse()) {
    if (at <= s + start - t) break;
    s += start - t;
    t = start;
    if (at < s + put.length) return Math.min(t + at - s, end);
    s += put.length;
    t = end;
  }
  return t + at - s;
}

function pointAt(x, y) {
  const p = document.caretPositionFromPoint?.(x, y);
  if (p) return [p.offsetNode, p.offset];
  const r = document.caretRangeFromPoint?.(x, y); // Safari
  return r && [r.startContainer, r.startOffset];
}

const before = (el, node, offset) => {
  const r = document.createRange();
  r.setStart(el, 0);
  r.setEnd(node, offset);
  return r.toString().length;
};

/** The selection in an item's text (its Markdown) that a click on `el`, which shows it, stands for: [start, end]. */
export function clicked(el, text, e) {
  const shown = el.textContent;
  const inEl = (node) => node && el.contains(node);
  // Words selected with the mouse stay selected.
  const s = window.getSelection();
  if (s && !s.isCollapsed && inEl(s.anchorNode) && inEl(s.focusNode))
    return [before(el, s.anchorNode, s.anchorOffset), before(el, s.focusNode, s.focusOffset)].sort((a, b) => a - b).map((at) => placeIn(text, shown, at));
  const p = e.detail && pointAt(e.clientX, e.clientY); // detail 0: pressed by a screen reader or a key, not at a place
  const at = placeIn(text, shown, p && inEl(p[0]) ? before(el, ...p) : shown.length);
  return [at, at];
}
