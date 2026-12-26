import { useCallback, useEffect } from 'react';
import { shiftOffset } from '../../merge';

/**
 * The caret in the note's plain text fields, as { field: 'title' | 'content', start, end } in the title or the
 * Markdown: the title, the Markdown field, or a checklist's items. null when it's somewhere else.
 */
export function plainCaret({ titleRef, textRef, listRef }) {
  const el = document.activeElement;
  const field = el && (el === titleRef.current ? 'title' : el === textRef.current ? 'content' : null);
  if (field) return { field, start: el.selectionStart, end: el.selectionEnd };
  const sel = listRef.current?.selection();
  return sel ? { field: 'content', ...sel } : null;
}

/**
 * How a text that wasn't typed here reaches the open editor. useNoteDoc's show() calls `showRef.current(before, next,
 * sel, own)` just before React draws the new text, and what it returns just after. The rich editor takes the text here and
 * keeps the caret itself. A checklist takes it here too; its caret, and the one in the plain fields (see plainCaret), is
 * put back by the function returned. sel: where the caret goes, when the caller knows ({ field, start, end } from live
 * editing); otherwise it stays with the text it was in. own: the person changed it, by another way than typing: a step for
 * undo.
 */
export function useShowText(showRef, { titleRef, textRef, listRef, richEd, source }) {
  const before = useCallback(
    (was, next, sel, own) => {
      if (next.content !== undefined) richEd()?.setMarkdown(next.content, own);
      if (next.content !== undefined && own && textRef.current) source.changed(was.content, next.content);
      const now = plainCaret({ titleRef, textRef, listRef });
      if (next.content !== undefined) listRef.current?.setMarkdown(next.content);
      const text = now && next[now.field];
      if (!now || text === undefined || text === was[now.field] || (sel && sel.field !== now.field)) return undefined;
      const [start, end] = sel ? [sel.start, sel.end] : [now.start, now.end].map((o) => shiftOffset(was[now.field], text, o));
      return () => {
        const el = (now.field === 'title' ? titleRef : textRef).current;
        if (!el) listRef.current?.select(start, end);
        else if (document.activeElement === el) el.setSelectionRange(Math.min(start, el.value.length), Math.min(end, el.value.length));
      };
    },
    [titleRef, textRef, listRef, richEd, source],
  );
  useEffect(() => {
    showRef.current = before;
  }, [showRef, before]);
}
