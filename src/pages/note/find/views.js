// The three editors a note can be open in, for finding (finder.js). Each says what it shows, and where that is on the page:
//   pieces()          the text as people see it, in pieces (words.js)
//   range(match)      the match as a Range, or null when it isn't on the page
//   box(match)        what to scroll to when it has no range
//   selection()       a Range at what is selected, or null
//   offsets(match)    its place in the note's Markdown, or null
//   leave(match)      puts the caret behind it. focus: and the focus, so that typing goes on there
//   unfold()          brings out what is folded away
//   rest()            the text is being changed, and it will be a moment before pieces() is asked for again
//   stop()
// again(): what they call when the text changed or was drawn anew, which takes the ranges away. (The Markdown field doesn't
// know when: see FindBar.)
import { flushSync } from 'react-dom';
import { piece } from './words';
import { watchText } from '../../../textScale';
import { placeIn, rangeIn } from './show';

function watch(el, again) {
  const changes = new MutationObserver(again);
  changes.observe(el, { childList: true, characterData: true, subtree: true, attributeFilter: ['data-folded'] });
  return () => changes.disconnect();
}

/** Rich text. The pieces are its blocks, kept for as long as they stay the same. (Not those with cards or links to notes
 *  in them: what these show is drawn a moment after they are in the text.) */
function richText({ richRef }, again) {
  const rd = richRef.current;
  if (!rd?.editor || !rd.bridge) return null;
  const { view } = rd.editor;
  const known = new WeakMap();
  // A block's words, and which part of it (a text, or a card, a formula, a note's link: `dom`) starts where in them.
  const read = (node, pos) => {
    let text = '';
    let keep = true;
    const parts = [];
    const add = (part, at) => {
      const dom = part.isText ? null : view.nodeDOM(at);
      keep &&= part.isText || !!part.attrs.latex;
      parts.push({ from: text.length, at: at - pos, dom, latex: part.attrs.latex });
      text += part.isText ? part.text : part.attrs.latex || dom?.textContent || '\n';
    };
    if (node.isTextblock) node.forEach((part, at) => add(part, pos + 1 + at));
    else add(node, pos);
    const words = piece(text, { parts });
    if (keep) known.set(node, words);
    return words;
  };
  // Where a letter of a match is on the page. A formula is drawn in a way of its own: it counts as a whole.
  const placeOf = ({ piece: { parts, pos } }, at, after) => {
    const part = parts.findLast((p) => (after ? p.from < at : p.from <= at));
    if (!part.dom) {
      const { node, offset } = view.domAtPos(pos + part.at + at - part.from, after ? -1 : 1);
      return [node, offset];
    }
    const dom = part.dom.isConnected ? part.dom : view.nodeDOM(pos + part.at);
    return part.latex ? [dom, after ? dom.childNodes.length : 0] : placeIn(dom, at - part.from, after);
  };
  const markdown = ({ piece: { parts, pos } }, at, after) => {
    const part = parts.findLast((p) => (after ? p.from < at : p.from <= at));
    return rd.bridge.posToOffset(view.state.doc, pos + part.at + (part.dom ? +!!after : at - part.from));
  };
  const range = (match) => {
    const r = new Range();
    r.setStart(...placeOf(match, match.from));
    r.setEnd(...placeOf(match, match.to, true));
    return r;
  };
  const offsets = (match) => [markdown(match, match.from), markdown(match, match.to, true)];
  return {
    pieces() {
      const all = [];
      view.state.doc.descendants((node, pos) => {
        if (!node.isTextblock && !(node.isAtom && node.isBlock)) return true;
        // (A diagram shows, not its code.)
        if (node.type.spec.code && view.nodeDOM(pos)?.querySelector('[data-folded="1"]')) return false;
        all.push({ ...(known.get(node) || read(node, pos)), pos });
        return false;
      });
      return all;
    },
    range,
    selection() {
      const { from } = view.state.selection;
      const { node, offset } = view.domAtPos(from, 1);
      const r = new Range();
      r.setStart(node, offset);
      return r;
    },
    offsets,
    leave(match, focus) {
      const [, end] = offsets(match);
      rd.select(end, end, { focus, scroll: false });
    },
    stop: watch(view.dom, again),
  };
}

/** A checklist. The pieces are its items; the ticked ones may be folded away. */
function checklist({ listRef }, again) {
  const box = listRef.current?.box;
  if (!box) return null;
  return {
    pieces: () => [
      ...[...box.querySelectorAll('.cl-text')].map((el) => piece(el.value ?? el.textContent, { el })),
      ...listRef.current.folded().map((text) => piece(text)),
    ],
    range: ({ piece: { el }, from, to }) => (el && !('value' in el) ? rangeIn(el, from, to) : null),
    box: ({ piece: { el } }) => el,
    selection: () => null,
    offsets: () => null,
    leave: ({ piece: { el } }, focus) => focus && el?.focus({ preventScroll: true }),
    unfold: () => flushSync(listRef.current.unfold),
    stop: watch(box, again), // (rows turn into a field and back)
  };
}

// What makes the lines of a text break where they do.
// (`font` alone has no value where ligatures are off.)
const LOOKS = ['fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'fontVariantLigatures', 'letterSpacing', 'lineHeight', 'lineBreak', 'overflowWrap', 'tabSize', 'textAutospace', 'textWrap', 'whiteSpace', 'wordBreak'];

/** The Markdown field. A copy of its text that can't be seen lies under it, as nothing can be drawn in a field. */
function markdown({ textRef, selRef }) {
  const field = textRef.current;
  if (!field) return null;
  const root = field.parentElement;
  const under = document.createElement('div');
  under.ariaHidden = 'true';
  const dress = () => {
    const looks = getComputedStyle(field);
    for (const name of LOOKS) under.style[name] = looks[name];
  };
  dress();
  const unwatch = watchText(dress);
  Object.assign(under.style, { position: 'absolute', inset: 0, paddingTop: getComputedStyle(root).paddingTop, color: 'transparent', webkitTextFillColor: 'transparent', pointerEvents: 'none' });
  root.parentElement.prepend(under);
  let lines = null;
  let text = null;
  const draw = () => {
    if (text !== field.value) {
      text = field.value;
      lines = null;
      under.textContent = `${text}\n`;
    }
    under.style.display = '';
  };
  draw();
  const range = ({ at, from, to }) => rangeIn(under, at, at + to - from);
  return {
    rest: () => (under.style.display = 'none'), // (so that typing doesn't wait for its lines to be laid out)
    pieces() {
      draw();
      return (lines ||= text.split('\n').map((line) => piece(line)));
    },
    range,
    selection: () => rangeIn(under, field.selectionStart, field.selectionStart),
    offsets: ({ at, from, to }) => [at, at + to - from],
    leave({ at, from, to }, focus) {
      const end = at + to - from;
      selRef.current = [end, end];
      if (!focus) return;
      field.focus({ preventScroll: true });
      field.setSelectionRange(end, end);
    },
    stop() {
      unwatch();
      under.remove();
    },
  };
}

export const VIEWS = { rich: richText, checklist, source: markdown };
