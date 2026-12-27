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
 * keeps the caret itself, unless sel says where it goes. A checklist takes it here too; its caret, and the one in the plain
 * fields (see plainCaret), is put back by the function returned.
 * - sel: where the caret goes, when the caller knows ({ field, start, end } from live editing); otherwise it stays with the
 *   text it was in.
 * - own: the person changed it, by another way than typing: a step for undo.
 * - selRef: the Markdown field's last selection, for when it lost the focus.
 * - onListGone([start, end]): the caret was in a checklist, and with this text the page shows the note in another editor.
 */
export function useShowText(showRef, { titleRef, textRef, listRef, selRef, richEd, source, onListGone }) {
  const before = useCallback(
    (was, next, sel, own) => {
      const rd = richEd();
      if (rd && next.content !== undefined) {
        const place = sel?.field === 'content';
        rd.setMarkdown(next.content, { now: place, own });
        if (place) rd.select(sel.start, sel.end, { focus: false });
      }
      if (next.content !== undefined && own && textRef.current) source.changed(was.content, next.content);
      // Without the focus (a menu is open, say) the field forgets where its caret was: the place kept for it moves along.
      if (next.content !== undefined && textRef.current) selRef.current &&= selRef.current.map((o) => shiftOffset(was.content, next.content, o));
      const now = plainCaret({ titleRef, textRef, listRef });
      if (next.content !== undefined) listRef.current?.setMarkdown(next.content, { own });
      const text = now && next[now.field];
      if (!now || text === undefined || text === was[now.field] || (sel && sel.field !== now.field)) return undefined;
      const [start, end] = sel ? [sel.start, sel.end] : [now.start, now.end].map((o) => shiftOffset(was[now.field], text, o));
      const inList = now.field === 'content' && document.activeElement !== textRef.current;
      return () => {
        if (inList) return listRef.current ? listRef.current.select(start, end) : text && onListGone([start, end]);
        const el = (now.field === 'title' ? titleRef : textRef).current;
        if (document.activeElement === el) el.setSelectionRange(Math.min(start, el.value.length), Math.min(end, el.value.length));
      };
    },
    [titleRef, textRef, listRef, selRef, richEd, source, onListGone],
  );
  useEffect(() => {
    showRef.current = before;
  }, [showRef, before]);
}
