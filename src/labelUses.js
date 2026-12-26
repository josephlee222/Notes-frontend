// What names a label besides the notes that have it: a public notebook, and AI apps limited to it. A label that is
// renamed takes them along (see labelMoves.js). When it becomes one with another, or is put under one, notes can get to
// be seen by more than before; planMove says which, so that the person can be asked.
import { Api } from './api';
import { waiting } from './labelMoves';
import { isLocked } from './lockedText';
import { isUnder, labelKey, movedLabel, owns } from './notes';

/** The uses once the server has been told `body` (as app/label_uses.py works it in). */
export function usesAfter(uses, { from, to, notebooks, apps }) {
  const move = (label) => movedLabel(label, from, to);
  return {
    notebooks: !notebooks
      ? uses.notebooks
      : to
        ? uses.notebooks.map((n) => ({ ...n, label: move(n.label) }))
        : uses.notebooks.filter((n) => labelKey(n.label) !== labelKey(from)),
    apps: !apps || !to ? uses.apps : uses.apps.map((a) => ({ ...a, labels: a.labels.map(move) })),
  };
}

/** Resolves to { notebooks: [{ label, url, … }], apps: [{ name, labels }] }, or null: offline, or the server stumbled. */
const askUses = () =>
  Api.labelUses().then(
    (uses) => (uses?.apps ? waiting().reduce((u, { body }) => (body.undo ? u : usesAfter(u, body)), uses) : null),
    () => null,
  );

const PATIENCE = 4000; // how long a change waits for the answer

/** Keeps the uses while labels are edited. onChange(uses): they are these now; null when they aren't known. */
export function followUses(onChange) {
  let uses = null;
  let asked = Promise.resolve(null); // undefined when there was no answer in time
  const set = (now) => {
    uses = now;
    asked = Promise.resolve(now);
    onChange(now);
  };
  const ask = () => {
    const answer = askUses();
    const soon = (asked = Promise.race([answer, new Promise((done) => setTimeout(done, PATIENCE))]));
    uses = null;
    answer.then((now) => asked === soon && set(now));
    return soon;
  };
  return {
    ask,
    /** The uses, to decide what a change has to ask: waits for an answer on its way, and tries again if it failed. */
    now: async () => {
      const now = await asked;
      return now === null && navigator.onLine ? ask() : now;
    },
    /** The server is going to be told of these changes. Returns a function that takes that back. */
    told: (bodies) => {
      const before = uses;
      set(uses && bodies.reduce(usesAfter, uses));
      return () => set(before);
    },
  };
}

const under = (tags, labels) => (tags || []).some((tag) => labels.some((label) => isUnder(tag, label)));

/**
 * What the public and AI apps see of these notes once the label `from` is called `to`: how many notes they see that
 * they don't see now. has(label): whether that is a label already, besides `from`.
 *  notebooks: the ones that would come along; shows: { stay, along }, with the notebooks left out and with them;
 *  apps: [{ name, limited, stay, along }] of the apps this is about; limited: to the label itself, or one under it.
 *  joins, of a notebook or an app: along, it would be of a label that was there already and wasn't its own.
 */
export function planMove({ notes, uses, from, to, has }) {
  const move = (label) => movedLabel(label, from, to);
  const open = notes.filter((n) => !isLocked(n));
  const more = (list, now, then) => list.filter((n) => under((n.tags || []).map(move), then) && !under(n.tags, now)).length;
  const published = (uses?.notebooks || []).map((n) => n.label);
  const onSite = open.filter((n) => owns(n) && !n.archived);
  return {
    notebooks: (uses?.notebooks || []).filter((n) => isUnder(n.label, from)).map((n) => ({ ...n, joins: has(move(n.label)) })),
    shows: {
      stay: more(onSite, published, published.filter((label) => !isUnder(label, from))),
      along: more(onSite, published, published.map(move)),
    },
    apps: (uses?.apps || [])
      .map(({ name, labels }) => ({
        name,
        limited: under(labels, [from]),
        joins: labels.some((l) => isUnder(l, from) && has(move(l)) && !under([move(l)], labels)),
        stay: more(open, labels, labels),
        along: more(open, labels, labels.map(move)),
      }))
      .filter((a) => a.limited || a.stay),
  };
}

/** What to tell the server about a move. known: whether the uses are known; merging: `to` is a label already.
 *  notebooks, apps: whether those that join another label come along. The others do in any case. */
export function movesFor({ from, to, plan, known, merging, notebooks = true, apps = true }) {
  // Not known (offline), a merge could make notes public that nobody was asked about: then they stay behind, empty.
  if (merging && !known) return [];
  const off = notebooks ? [] : plan.notebooks.filter((n) => n.joins);
  const body = {
    notebooks: !merging || plan.notebooks.length > off.length,
    apps: apps && (!merging || plan.apps.some((a) => a.limited)),
  };
  return [...off.map(({ label }) => ({ from: label, to: null, notebooks: true })), ...(body.notebooks || body.apps ? [{ from, to, ...body }] : [])];
}
