// The things of a list, each drawn in an element of its own that stays with it: what lists and boards are made of.
import { animate, leave, place } from 'notes-kit';
import { compile, isYes } from './expr.js';
import { sorted } from './functions.js';
import { pressable } from './parts/tools.js';
import { namesOf } from './texts.js';

/** The things of a list, as they show: those that fit, in order, no more than there may be. [{ item, index }] */
export function things(p) {
  let list = p.value('items', []);
  if (!Array.isArray(list)) list = list && typeof list === 'object' ? Object.values(list) : [];
  let all = list.map((item, index) => ({ item, index }));
  const { only, sortBy, down, most } = p.props;
  if (only && !compile(only).error) all = all.filter((at) => isYes(compile(only).run(namesOf({ ...p.scope, ...at }))));
  if (sortBy) {
    const places = sorted(all.map(({ item }, i) => ({ i, by: item?.[sortBy] ?? item })), 'by', down);
    all = places.map(({ i }) => all[i]);
  } else if (down) all.reverse();
  return +most ? all.slice(0, +most) : all;
}
/** (On the canvas.) A few are enough there: the first is the one that is planned, the others show how it goes on. */
export const planned = (p, all, most) => (all.length ? all : p.samples(p.props.items).map((item, index) => ({ item, index }))).slice(0, most);

const SOFT = 40; // no more things than this come and go softly at once: to measure and move a thousand takes long

/**
 * Keeps the elements. make() makes one: { el, inner }, and the parts are drawn in `inner`, which can be pressed.
 *   draw(all)   what things() gave, in the same order: [{ el, inner, at }]
 *   put([[host, nodes], …])   into their places, after draw(). What is new and what is gone comes and goes softly
 *   clear()     there are none any more
 */
export function keepRows(p, make) {
  const rows = new Map(); // key -> { el, inner, at, turn, isNew }
  let gone = [];
  let first = true;
  return {
    draw(all) {
      const next = new Map();
      const seen = new Map(); // (the same text twice in a list is two things)
      for (const at of all) {
        const isThing = at.item && typeof at.item === 'object';
        const name = !isThing ? `${typeof at.item} ${at.item}` : at.item.id == null ? `at ${at.index}` : `# ${at.item.id}`;
        const times = (seen.get(name) || 0) + 1;
        seen.set(name, times);
        const key = `${times} ${name}`;
        let it = rows.get(key);
        if (!it) {
          it = { ...make(), isNew: true };
          it.turn = pressable(it.inner, (e) => p.press(e, it.at));
        }
        it.at = at;
        p.children(it.inner, at);
        it.turn(!p.design && p.pressable);
        next.set(key, it);
      }
      gone = [...rows].filter(([key]) => !next.has(key)).map(([, it]) => it);
      rows.clear();
      next.forEach((it, key) => rows.set(key, it));
      return [...rows.values()];
    },
    put(places) {
      const soft = (some) => !first && !p.design && some.length <= SOFT;
      const isSoft = soft(gone);
      for (const it of gone) {
        p.drop(it.inner);
        if (!isSoft) {
          it.el.remove();
          continue;
        }
        // (It closes up instead of jumping, with the gap under it.)
        it.el.style.overflow = 'hidden';
        leave(it.el, { frames: [{ height: `${it.el.offsetHeight}px`, opacity: 1 }, { height: 0, opacity: 0, paddingBlock: 0, marginBottom: `${-parseFloat(getComputedStyle(it.el.parentNode).rowGap) || 0}px` }], duration: 200 });
      }
      for (const [host, nodes] of places) {
        // (What is on its way out stays between the others until it is gone.)
        const shown = nodes.filter(Boolean);
        [...host.children].forEach((n, i) => n.inert && shown.splice(Math.min(i, shown.length), 0, n));
        place(host, shown);
      }
      const fresh = [...rows.values()].filter((it) => it.isNew);
      for (const it of fresh) {
        if (soft(fresh)) animate(it.el, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
        it.isNew = false;
      }
      [first, gone] = [false, []];
    },
    clear: () => rows.forEach((it) => p.drop(it.inner)),
  };
}
