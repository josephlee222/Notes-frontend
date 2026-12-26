import { useCallback, useEffect } from 'react';
import { shiftOffset } from '../../merge';

/**
 * How a text that wasn't typed here reaches the open editor. useNoteDoc's show() calls `showRef.current(before, next,
 * sel)` just before React draws the new text, and what it returns just after. The rich editor takes the text here and
 * keeps the caret itself; in the title, the Markdown field and the checklist (`listRef`) it is put back by the
 * function returned. sel: where the caret goes, when the caller knows ({ field, start, end } from live editing);
 * otherwise it stays with the text it was in.
 */
export function useShowText(showRef, { titleRef, textRef, listRef, richEd }) {
  const before = useCallback(
    (was, next, sel) => {
      if (next.content !== undefined) richEd()?.setMarkdown(next.content);
      const moved = (field, at) => at.map((o) => shiftOffset(was[field], next[field], o));
      const item = next.content !== undefined && listRef.current?.selection();
      if (item) {
        const at = moved('content', item);
        return () => listRef.current?.select(...at);
      }
      const el = document.activeElement;
      const field = el && (el === titleRef.current ? 'title' : el === textRef.current ? 'content' : null);
      if (!field || next[field] === undefined || (sel && sel.field !== field)) return undefined;
      const at = sel ? [sel.start, sel.end] : moved(field, [el.selectionStart, el.selectionEnd]);
      return () => document.activeElement === el && el.setSelectionRange(...at.map((o) => Math.min(o, el.value.length)));
    },
    [titleRef, textRef, listRef, richEd],
  );
  useEffect(() => {
    showRef.current = before;
  }, [showRef, before]);
}
