import { changeNote } from '../../db';
import { emitNotesChanged } from '../../sync';

/** The number on a note's card and in its header, without waiting for the next sync: comment_count of them are open. */
export async function keepCount(noteId, comment_count, comment_total) {
  let changed = false;
  await changeNote(noteId, (n) => {
    changed = !!n && (n.comment_count !== comment_count || n.comment_total !== comment_total);
    return changed ? { ...n, comment_count, comment_total } : undefined;
  });
  if (changed) emitNotesChanged();
}
