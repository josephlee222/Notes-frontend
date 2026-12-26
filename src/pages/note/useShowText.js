import { useCallback, useEffect } from 'react';
import { isChecklist } from '../../components/checklist';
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
 * sel)` just before React draws the new text, and what it returns just after. The rich editor takes the text here and
 * keeps the caret itself. A checklist takes it here too; its caret, and the one in the plain fields (see plainCaret), is
 * put back by the function returned. sel: where the caret goes, when the caller knows ({ field, start, end } from live
 * editing); otherwise it stays with the text it was in. onText([start, end]): the text with the caret at start..end isn't a
 * checklist any more, and the editor for it comes up next.
 */
export function useShowText(showRef, { titleRef, textRef, listRef, richEd, onText }) {
  const before = useCallback(
    (was, next, sel) => {
      if (next.content !== undefined) richEd()?.setMarkdown(next.content);
      const now = plainCaret({ titleRef, textRef, listRef });
      if (next.content !== undefined) listRef.current?.setMarkdown(next.content);
      const text = now && next[now.field];
      if (!now || text === undefined || text === was[now.field] || (sel && sel.field !== now.field)) return undefined;
      const [start, end] = sel ? [sel.start, sel.end] : [now.start, now.end].map((o) => shiftOffset(was[now.field], text, o));
      if (now.field === 'content' && listRef.current && !isChecklist(text)) {
        onText([start, end]);
        return undefined;
      }
      return () => {
        const el = (now.field === 'title' ? titleRef : textRef).current;
        if (!el) listRef.current?.select(start, end);
        else if (document.activeElement === el) el.setSelectionRange(Math.min(start, el.value.length), Math.min(end, el.value.length));
      };
    },
    [titleRef, textRef, listRef, richEd, onText],
  );
  useEffect(() => {
    showRef.current = before;
  }, [showRef, before]);
}
