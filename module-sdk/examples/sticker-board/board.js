// The open board: its things in order, every change to them, and taking changes back. What a thing is is said in kinds.js.
//
// A change is a set of things by their ids, each as it should be from now on, or null to take it away. Undoing puts back what was
// changed about each of them, so it leaves alone what else happened meanwhile, here or on another device.
import { clamp, FAR } from './geometry.js';
import { onto } from './merge.js';

export const PAPER = '#paper';
const MOST_STEPS = 200;
/** Changes of one kind this close together are one step to undo (an arrow key held down). */
const TOGETHER = 900;

const rounded = (n, to) => Math.round(n * to) / to;
const place = (n) => rounded(clamp(n, -FAR, FAR), 10);
/** A thing as it is kept: places to a tenth of a step, and none so far out that nobody finds it. */
export const tidy = (item) => ({ ...item, x: place(item.x), y: place(item.y), turn: rounded(item.turn, 10), size: rounded(item.size, 1000) });

/**
 * id: its own. list: what the store keeps of the board (createList). onChange(ids, { quick }): things changed, `quick` when they should
 * just be there, without moving. settle(item): what is known by now of a thing that `waits`, or null when it will never be one.
 */
export function createBoard({ id: own, list, onChange = () => {}, settle = (item) => item, clock = Date.now }) {
  let done = [];
  let undone = [];
  let last = { what: null, at: 0 };

  const now = (id) => list.get(id);
  function put(things, how) {
    list.set(things);
    onChange(Object.keys(things), how);
  }
  /** side: which of [before, after] is wanted. */
  function step(from, to, side) {
    last = { what: null, at: 0 };
    while (from.length) {
      const next = {};
      const entry = {};
      for (const [id, sides] of Object.entries(from.pop())) {
        const is = now(id);
        const then = onto(is, sides[1 - side], sides[side]);
        if (then === is) continue;
        next[id] = then;
        entry[id] = side ? [is, then] : [then, is];
      }
      // (All of it was changed again on another device: then the step before that is meant.)
      if (!Object.keys(next).length) continue;
      to.push(entry);
      put(next, {});
      return Object.keys(next);
    }
    onChange([], {});
    return null;
  }

  return {
    id: own,
    get: now,
    /** The things from the lowest to the topmost: [[id, item]]. */
    get items() {
      return list.all.filter(([id]) => !id.startsWith('#')).sort(([a, x], [b, y]) => (x.z || 0) - (y.z || 0) || (a < b ? -1 : 1));
    },
    get paper() {
      return now(PAPER)?.paper || null;
    },
    get top() {
      return Math.max(0, ...list.all.map(([, item]) => item.z || 0));
    },
    get bottom() {
      return Math.min(0, ...list.all.map(([, item]) => item.z || 0));
    },

    /** Change things. what: a word for the kind of change; the same one again soon after belongs to the same step. */
    change(things, { what = null, quick = false } = {}) {
      const entry = {};
      for (const [id, item] of Object.entries(things)) {
        const it = item?.waits ? settle(item) : item;
        if (it || !item) entry[id] = [now(id), it && (id === PAPER ? it : tidy(it))];
      }
      if (!Object.keys(entry).length) return;
      const same = what && what === last.what && clock() - last.at < TOGETHER && Object.keys(entry).join() === Object.keys(done.at(-1) || {}).join();
      if (same) for (const [id, [, after]] of Object.entries(entry)) done.at(-1)[id][1] = after;
      else done = [...done.slice(1 - MOST_STEPS), entry];
      undone = [];
      last = { what, at: clock() };
      put(Object.fromEntries(Object.entries(entry).map(([id, sides]) => [id, sides[1]])), { quick });
    },
    /** Something became known about each thing that is(item), like where its photo is now. It isn't a step of its own, and holds for all
     *  steps. */
    learn(is, facts, forget = []) {
      const with_ = (item) => {
        if (!item || !is(item)) return item;
        const next = { ...item, ...facts };
        for (const name of forget) delete next[name];
        return next;
      };
      for (const entry of [...done, ...undone]) for (const id of Object.keys(entry)) entry[id] = entry[id].map(with_);
      const known = list.all.filter(([, item]) => is(item)).map(([id, item]) => [id, with_(item)]);
      if (known.length) put(Object.fromEntries(known), { quick: true });
    },
    /** Things that come by themselves, and not in a step that could be undone. */
    bring: (things) => put(things, {}),
    /** The things that is(item) never came to be: they go, and so does every step with them. */
    drop(is) {
      const without = (steps) => steps.map((entry) => Object.fromEntries(Object.entries(entry).filter(([, sides]) => !sides.some((item) => item && is(item))))).filter((entry) => Object.keys(entry).length);
      done = without(done);
      undone = without(undone);
      const gone = list.all.filter(([, item]) => is(item)).map(([id]) => [id, null]);
      if (gone.length) put(Object.fromEntries(gone), {});
    },
    get canUndo() {
      return done.length > 0;
    },
    get canRedo() {
      return undone.length > 0;
    },
    /** Take the last step back. Gives the ids of what it was about. */
    undo: () => step(done, undone, 0),
    redo: () => step(undone, done, 1),
  };
}
