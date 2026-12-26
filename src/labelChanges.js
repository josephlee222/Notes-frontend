// Renaming, merging and deleting a label in all of a person's notes: their own, and those others share with them, whose
// labels are theirs too. Both resolve to { count, undo }: how many notes had it, and a function that gives every note
// the labels back that it had.
import { carry } from './noteFields';
import { allNotes, dedupeLabels, getExtraLabels, labelKey, LABEL_MAX, setExtraLabels, updateNotes } from './notes';

async function relabel(notes, change) {
  const { count, undo } = await updateNotes(
    notes.map((n) => n.id),
    (n) => ({ tags: change(n.tags || []) }),
  );
  // Labels kept without a note are changed as well.
  const before = getExtraLabels();
  setExtraLabels(change(before));
  const after = getExtraLabels();
  return {
    count,
    undo: () => {
      const now = { tags: getExtraLabels() };
      setExtraLabels({ ...now, ...carry(now, { tags: after }, { tags: before }) }.tags);
      return undo();
    },
  };
}

const having = async (match) => (await allNotes()).filter((n) => (n.tags || []).some(match));

/** Renames a label and what is nested under it; to the name of another label, it becomes one with that. False, and
 *  nothing changes, when that would make a label longer than the server keeps: cut short, two could become one. */
export async function renameLabel(from, to) {
  const key = labelKey(from);
  const under = (t) => labelKey(t) === key || labelKey(t).startsWith(`${key}/`);
  const renamed = (t) => (under(t) ? to + t.trim().slice(from.trim().length) : t);
  const notes = await having(under);
  if ([from, ...notes.flatMap((n) => n.tags)].some((t) => under(t) && renamed(t).length > LABEL_MAX)) return false;
  return relabel(notes, (tags) => dedupeLabels(tags.map(renamed)));
}

/** Deletes a label. What is nested under it stays. */
export async function deleteLabel(label) {
  const is = (t) => labelKey(t) === labelKey(label);
  return relabel(await having(is), (tags) => tags.filter((t) => !is(t)));
}
