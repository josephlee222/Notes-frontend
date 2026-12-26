import { Fragment } from '@tiptap/pm/model';

/**
 * Put new blocks in the place of old ones (MarkdownBridge.splice), changing only the part of them that differs: a caret
 * in another list item or table cell isn't touched. Returns the transaction and what it changed: from, to, and by how
 * much what follows moved.
 */
export function replaceBlocks(state, change) {
  const whole = state.tr.replaceWith(change.from, change.to, Fragment.from(change.nodes));
  const was = state.doc.content;
  const next = whole.doc.content;
  const from = was.findDiffStart(next);
  if (from != null) {
    let { a: to, b: end } = was.findDiffEnd(next);
    // (The same text on both sides, as when a letter is doubled: the two searches run past each other.)
    const over = Math.max(0, from - Math.min(to, end));
    to += over;
    end += over;
    const tr = state.tr.replace(from, to, whole.doc.slice(from, end));
    if (tr.doc.eq(whole.doc)) return { tr, from, to, by: end - to };
  }
  return { tr: whole, from: change.from, to: change.to, by: next.size - was.size };
}
