// What names a label besides the notes that have it: a public notebook, and AI apps limited to it. A label that is
// renamed takes them along (see labelMoves.js). When it becomes one with another, or is put under one, notes can get to
// be seen by more than before; planMove says which, so that the person can be asked.
import { Api } from './api';
import { waiting } from './labelMoves';
import { isLocked } from './lockedText';
import { isUnder, labelKey, movedLabel, owns } from './notes';

/** The uses once the server has been told `body` (as app/label_uses.py works it in). */
export function usesAfter(uses, { from, to, notebooks, apps, recursive }) {
  const move = (label) => movedLabel(label, from, to);
  const gone = (label) => (recursive ? isUnder(label, from) : labelKey(label) === labelKey(from));
  return {
    notebooks: !notebooks ? uses.notebooks : to ? uses.notebooks.map((n) => ({ ...n, label: move(n.label) })) : uses.notebooks.filter((n) => !gone(n.label)),
    apps: !apps || !to ? uses.apps : uses.apps.map((a) => ({ ...a, labels: a.labels.map(move) })),
  };
}

/** Resolves to { notebooks: [{ label, url, … }], apps: [{ name, labels }] }, or null: offline, or an older server. */
export const askUses = () =>
  Api.labelUses().then(
    (uses) => (uses?.apps ? waiting().reduce((u, { body }) => (body.undo ? u : usesAfter(u, body)), uses) : null),
    () => null,
  );

const under = (tags, labels) => (tags || []).some((tag) => labels.some((label) => isUnder(tag, label)));

/**
 * What the public and AI apps see of these notes once the label `from` is called `to`: how many notes they see that
 * they don't see now.
 *  notebooks: the ones that would come along; shows: { stay, along }, with the notebooks left out and with them;
 *  apps: [{ name, limited, stay, along }] of the apps this is about; limited: to the label itself, or one under it.
 */
export function planMove({ notes, uses, from, to }) {
  const move = (label) => movedLabel(label, from, to);
  const open = notes.filter((n) => !isLocked(n));
  const more = (list, now, then) => list.filter((n) => under((n.tags || []).map(move), then) && !under(n.tags, now)).length;
  const published = (uses?.notebooks || []).map((n) => n.label);
  const onSite = open.filter((n) => owns(n) && !n.archived);
  return {
    notebooks: (uses?.notebooks || []).filter((n) => isUnder(n.label, from)),
    shows: {
      stay: more(onSite, published, published.filter((label) => !isUnder(label, from))),
      along: more(onSite, published, published.map(move)),
    },
    apps: (uses?.apps || [])
      .map(({ name, labels }) => ({ name, limited: under(labels, [from]), stay: more(open, labels, labels), along: more(open, labels, labels.map(move)) }))
      .filter((a) => a.limited || a.stay),
  };
}

/** What to tell the server about a move. known: whether the uses are known; merging: `to` is a label already.
 *  notebooks, apps: whether they come along. */
export function movesFor({ from, to, plan, known, merging, notebooks = true, apps = true }) {
  // Not known (offline), a merge could make notes public that nobody was asked about: then they stay behind, empty.
  if (merging && !known) return [];
  const body = {
    notebooks: notebooks && (!merging || plan.notebooks.length > 0),
    apps: apps && (!merging || plan.apps.some((a) => a.limited)),
  };
  return [
    ...(!notebooks && plan.notebooks.length ? [{ from, to: null, notebooks: true, recursive: true }] : []),
    ...(body.notebooks || body.apps ? [{ from, to, ...body }] : []),
  ];
}
