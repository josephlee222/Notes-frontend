// Renaming, moving, merging and deleting a label: in all of a person's notes (their own, and those others share with
// them, whose labels are theirs too), in the preferences, in what this device remembers of labels, and in what the
// server knows of it besides (labelMoves.js). It is one change, and undo() takes all of it back.
import { labelGone } from './labelNow';
import { tellMoved } from './labelMoves';
import { carryList, carryPrefs, getLabelList, getLabelPrefs, HIDDEN, OPEN, RECENT, setLabelList, setLabelPrefs } from './labels';
import { allNotes, dedupeLabels, isUnder, labelKey, LABEL_MAX, listNotes, movedLabel, updateNotes } from './notes';

const LISTS = [OPEN, RECENT, HIDDEN];

/** has(label): whether one of these labels is that one, or nested under it. */
export function lookup(labels) {
  const keys = [...new Set(labels.map(labelKey))];
  return (label) => keys.some((k) => isUnder(k, label));
}
const inUse = async () => [...getLabelPrefs().extra, ...(await listNotes()).flatMap((n) => n.tags || [])];

// tags(labels): the labels of a note afterwards; prefs and lists: what those become; bodies: for the server.
// gone: [from, to] as pages and lists see it, taken back when undone unless the label became one with another.
async function relabel(notes, { tags, prefs, list, bodies, gone, merging }) {
  let back;
  const rest = () => {
    const before = [getLabelPrefs(), ...LISTS.map(getLabelList)];
    setLabelPrefs(prefs(before[0]));
    LISTS.forEach((key, i) => setLabelList(key, list(before[i + 1], key)));
    const after = [getLabelPrefs(), ...LISTS.map(getLabelList)];
    const untell = tellMoved(bodies);
    labelGone(...gone);
    back = () => {
      setLabelPrefs(carryPrefs(getLabelPrefs(), after[0], before[0]));
      LISTS.forEach((key, i) => setLabelList(key, carryList(getLabelList(key), after[i + 1], before[i + 1])));
      if (gone[1] && !merging) labelGone(gone[1], gone[0]);
      untell();
    };
  };
  // (The rest changes the moment the notes are stored, before anything is drawn again.)
  const { count, undo } = await updateNotes(notes.map((n) => n.id), (n) => ({ tags: tags(n.tags || []) }), rest);
  if (!count) rest();
  return { count, undo: async () => (await undo(back)).count || back() };
}

const having = async (match) => (await allNotes()).filter((n) => (n.tags || []).some(match));

/**
 * Renames a label and what is nested under it. To the name of another label, it becomes one with that, which keeps its
 * colour. bodies: what to tell the server. Resolves to { count, undo }, or false, and nothing changes, when that would
 * make a label longer than the server keeps: cut short, two could become one.
 */
export async function renameLabel(from, to, bodies = [{ from, to, notebooks: true, apps: true }]) {
  const move = (label) => movedLabel(label, from, to);
  const notes = await having((l) => isUnder(l, from));
  const { extra } = getLabelPrefs();
  if ([from, ...extra, ...notes.flatMap((n) => n.tags)].some((l) => isUnder(l, from) && move(l).length > LABEL_MAX)) return false;
  const has = lookup((await inUse()).filter((l) => !isUnder(l, from)));
  // What was kept of a label that isn't there any more doesn't come back with its name.
  const stays = (label) => isUnder(label, from) || !isUnder(label, to) || has(label);
  const moved = (labels) => dedupeLabels(labels.filter(stays).map(move));
  return relabel(notes, {
    tags: (labels) => dedupeLabels(labels.map(move)),
    prefs: (p) => {
      const kept = Object.entries(p.colors).filter(([k]) => stays(k));
      const [under, others] = [kept.filter(([k]) => isUnder(k, from)), kept.filter(([k]) => !isUnder(k, from))];
      return {
        pinned: moved(p.pinned),
        colors: Object.fromEntries([...others, ...under.map(([k, c]) => [labelKey(move(k)), c]).filter(([k]) => !has(k))]),
        extra: moved(p.extra),
      };
    },
    // (A label whose tasks show isn't hidden because one that was joins it. The other lists are of keys.)
    list: (labels, key) => (key === HIDDEN ? moved(labels.filter((l) => !isUnder(l, from) || !has(move(l)))) : moved(labels).map(labelKey)),
    bodies,
    gone: [from, to],
    merging: has(to),
  });
}

/** Deletes a label. What is nested under it stays. */
export async function deleteLabel(label, bodies = [{ from: label, to: null, notebooks: true }]) {
  const is = (l) => labelKey(l) === labelKey(label);
  const others = (labels) => labels.filter((l) => !is(l));
  const nested = lookup(others(await inUse()))(label);
  return relabel(await having(is), {
    tags: others,
    prefs: (p) => ({ pinned: others(p.pinned), extra: others(p.extra), colors: Object.fromEntries(Object.entries(p.colors).filter(([k]) => !is(k))) }),
    list: (labels) => (nested ? labels : others(labels)),
    bodies,
    gone: [label, null],
  });
}
