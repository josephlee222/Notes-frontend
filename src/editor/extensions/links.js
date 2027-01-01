import { Mark, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { addressesIn, AFTER_ADDRESS } from '../../markdown/addresses';

// Links in text, and web addresses that become links while people type or paste them.
//
// This is TipTap's link with our own rule for what an address is (markdown/addresses.js): TipTap's takes README.md,
// main.rs and archive.zip for websites, and a whole Japanese sentence for the end of an address.

/** Whether a link may lead there: a web, mail or phone address, or a place in the app. Never code (javascript:). */
export const isSafeAddress = (href) =>
  /^(?:(?:https?|ftps?|mailto|tel|callto|sms|cid|xmpp):|[^a-z]|[a-z0-9+.-]+(?:[^a-z+.\-:]|$))/i.test((href || '').replace(/[\p{Z}\p{Cc}]/gu, '')) || !href;

const KEY = new PluginKey('autolink');
const LINK_ATTRS = { target: '_blank', rel: 'noopener noreferrer nofollow' };

export const Link = Mark.create({
  name: 'link',
  priority: 1000,
  keepOnSplit: false,
  exitable: true,
  addAttributes: () => ({ href: { default: null }, title: { default: null } }),
  parseHTML: () => [{ tag: 'a[href]', getAttrs: (a) => (a.getAttribute('href') && isSafeAddress(a.getAttribute('href')) ? null : false) }],
  renderHTML: ({ HTMLAttributes }) => ['a', mergeAttributes(LINK_ATTRS, HTMLAttributes, isSafeAddress(HTMLAttributes.href) ? {} : { href: '' }), 0],
  addCommands() {
    const quietly = (run) => ({ chain }) => run(chain().setMeta(KEY, 'off')).run();
    return {
      setLink: (attrs) => (props) => isSafeAddress(attrs.href) && quietly((c) => c.setMark('link', attrs))(props),
      toggleLink: (attrs) => (props) => isSafeAddress(attrs?.href) && quietly((c) => c.toggleMark('link', attrs, { extendEmptyMarkRange: true }))(props),
      unsetLink: () => quietly((c) => c.unsetMark('link', { extendEmptyMarkRange: true })),
    };
  },
  addProseMirrorPlugins() {
    return [autolink(this.type)];
  },
});

// Addresses become links when they are done: with the space, the line end or the full-width sign after them. One that is
// a link already goes on being one as it is edited, up to where it ends.
function autolink(type) {
  const isComposed = (tr) => tr.getMeta('composition') !== undefined;
  return new Plugin({
    key: KEY,
    state: {
      // While an input method composes a word, the text around it is left alone, or the browser drops the word. What the
      // document was before is kept, to look at all of it when the word is done.
      init: () => null,
      apply: (tr, before, old, state) => {
        if (!tr.docChanged) return tr.getMeta(KEY) ? null : before;
        return isComposed(tr) && !/\s/.test(charBefore(state)) ? before || old.doc : null;
      },
    },
    props: {
      handleDOMEvents: {
        compositionend(view) {
          setTimeout(() => !view.isDestroyed && !view.composing && KEY.getState(view.state) && view.dispatch(view.state.tr.setMeta(KEY, 'composed')), 60);
          return false;
        },
      },
      // An address pasted over a selected word makes a link of the word.
      handlePaste(view, _e, slice) {
        const { selection, tr } = view.state;
        const text = slice.content.textBetween(0, slice.content.size, ' ', ' ').trim();
        const [address] = addressesIn(text, true);
        if (selection.empty || !address || address.start || address.end < text.length || !selection.$from.sameParent(selection.$to) || selection.$from.parent.type.spec.code) return false;
        view.dispatch(tr.addMark(selection.from, selection.to, type.create({ href: address.href })).setMeta(KEY, 'off'));
        return true;
      },
    },
    appendTransaction(trs, old, state) {
      if (KEY.getState(state) || trs.some((tr) => tr.getMeta('fromMarkdown') || tr.getMeta('history$') || tr.getMeta(KEY) === 'off')) return null;
      const before = KEY.getState(old) || old.doc;
      const from = before.content.findDiffStart(state.doc.content);
      if (from === null) return null;
      const ends = before.content.findDiffEnd(state.doc.content);
      const twice = Math.max(0, from - Math.min(ends.a, ends.b));
      const pasted = trs.some((tr) => /^(?:paste|drop)$/.test(tr.getMeta('uiEvent')));
      const tr = link(type, before, { from, to: ends.a + twice }, state, { from, to: ends.b + twice }, leftBlock(old, state), pasted);
      if (!tr.docChanged) return null;
      return tr.setStoredMarks(state.storedMarks).setMeta(KEY, 'off');
    },
  });
}

/** The link that the caret is in or at the edge of, or that all of the selection is in: { from, to, href }, or null. Between
 *  two links with nothing between them it is the one that begins at `begin`, or else the first. */
export function linkAt({ selection: { $from, from, to } }, begin) {
  const start = from - $from.parentOffset;
  const links = $from.parent.inlineContent ? linksIn($from.parent).filter((l) => start + l.from <= from && to <= start + l.to) : [];
  const link = links.find((l) => start + l.from === begin) || links[0];
  return link ? { from: start + link.from, to: start + link.to, href: link.mark.attrs.href } : null;
}

const charBefore = ({ doc, selection: { from } }) => doc.textBetween(Math.max(0, from - 1), from, '\n', ' ');

// The block whose end the caret has just left, with Enter.
function leftBlock(old, state) {
  const { $head, empty } = old.selection;
  if (!empty || !$head.parent.isTextblock) return null;
  const pos = $head.before();
  const { selection } = state;
  if (selection.head <= pos + $head.parentOffset + 1 || state.doc.nodeAt(pos)?.content.size !== $head.parentOffset) return null;
  return pos;
}

/** The links in a text block: { from, to, mark, text }, from and to in the block. */
export function linksIn(block) {
  const out = [];
  block.forEach((node, from) => {
    const mark = node.marks.find((m) => m.type.name === 'link');
    const last = out.at(-1);
    if (!mark) return;
    const text = node.isText ? node.text : ' ';
    if (last?.to === from && last.mark.eq(mark)) Object.assign(last, { to: from + node.nodeSize, text: last.text + text });
    else out.push({ from, to: from + node.nodeSize, mark, text });
  });
  return out;
}

const bare = (address) => (address || '').replace(/^(?:https?:\/\/|mailto:)/i, '');
const isItself = ({ mark, text }) => bare(mark.attrs.href) === bare(text);

// What changed (`was` in the document before, `now` in this one) -> a transaction with the links it makes or changes.
function link(type, before, was, state, now, left, pasted) {
  const { tr, schema } = state;
  const own = new Set(); // links in the changed place that were their own address
  const touches = (l, start, range) => start + l.from <= range.to && start + l.to >= range.from;
  const near = (doc, range, fn) =>
    doc.nodesBetween(Math.max(0, range.from - 1), Math.min(doc.content.size, range.to + 1), (node, pos) => {
      if (node.isTextblock && !node.type.spec.code) fn(node, pos + 1);
      return !node.isTextblock;
    });
  near(before, was, (block, start) => {
    for (const l of linksIn(block)) if (touches(l, start, was) && isItself(l)) own.add(l.mark.attrs.href);
  });
  near(state.doc, now, (block, start) => {
    const text = block.textBetween(0, block.content.size, undefined, ' ');
    const links = linksIn(block);
    const all = addressesIn(text, true);
    const add = (a) => {
      if (!block.rangeHasMark(a.start, a.end, schema.marks.code)) tr.addMark(start + a.start, start + a.end, type.create({ href: a.href }));
    };
    for (const l of links) {
      if (!touches(l, start, now)) continue;
      if (own.has(l.mark.attrs.href) && !isItself(l)) {
        tr.removeMark(start + l.from, start + l.to, l.mark);
        const address = all.find((a) => a.start >= l.from && a.start < l.to);
        if (address) add(address);
      } else if (start + l.to <= now.to) {
        // A space or a full-width sign typed at the end of a link comes after it.
        const [{ length }] = AFTER_ADDRESS.exec(l.text);
        const end = start + l.to;
        if (length && length < l.text.length) tr.removeMark(Math.max(now.from, end - length), end, l.mark);
      }
    }
    for (const a of all) {
      const within = (at) => at >= now.from && at < now.to;
      const done = a.done === text.length ? start - 1 === left : a.done && within(start + a.done);
      if ((done || (pasted && within(start + a.end - 1))) && !links.some((l) => l.from < a.end && l.to > a.start)) add(a);
    }
  });
  return tr;
}
