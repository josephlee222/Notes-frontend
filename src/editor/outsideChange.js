import { closeHistory } from '@tiptap/pm/history';
import { TextSelection } from '@tiptap/pm/state';
import { ReplaceStep } from '@tiptap/pm/transform';
import { shiftOffset } from '../merge';

/**
 * Markdown from outside (someone else typing in a live note, a restored version) as one change to the open editor,
 * which had `before`. Only what differs is replaced, so the caret, undo and the rest of the note stay put. `typing`:
 * the caret is in the note. `own`: the person did it, so it is a step to take back. null when the document already says
 * the same. Call bridge.adopt() once it is applied.
 */
export function outsideChange(state, bridge, before, md, typing, own = false) {
  const sel = state.selection;
  const caret = typing ? [sel.anchor, sel.head].map((p) => bridge.posToOffset(state.doc, p)) : null;
  const changes = bridge.splice(state.doc, md, typing ? [sel.anchor, sel.head] : null);
  if (!changes) return null;
  const tr = state.tr.setMeta('fromMarkdown', true).setMeta('addToHistory', own);
  if (own) closeHistory(tr);
  for (const c of changes) tr.step(new ReplaceStep(c.from, c.to, c.slice));
  // When the letter before the caret was replaced (its line was cut in two above it, say), the caret goes to the same
  // place in the Markdown. Else it stays with that letter: what someone else types right there comes after it, so two
  // people can write side by side.
  const gone = (p) => changes.some((c) => p > c.from && p <= c.to);
  if (caret && (gone(sel.anchor) || gone(sel.head))) {
    bridge.adopt(tr.doc);
    const [a, h] = caret.map((o) => Math.min(bridge.offsetToPos(tr.doc, shiftOffset(before, md, o)), tr.doc.content.size));
    try {
      tr.setSelection(TextSelection.between(tr.doc.resolve(a), tr.doc.resolve(h)));
    } catch {
      /* keep the mapped selection */
    }
  } else if (sel instanceof TextSelection) {
    const [a, h] = [sel.anchor, sel.head].map((p) => tr.doc.resolve(tr.mapping.map(p, -1)));
    tr.setSelection(TextSelection.between(a, h));
  }
  if (state.storedMarks) tr.setStoredMarks(state.storedMarks); // bold was just switched on for the next letter
  return tr;
}
