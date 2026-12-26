import { useCallback, useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { canAnimate } from './transitions';
import { DUR, EASE, TIMING } from './tokens';

/**
 * Expanding and collapsing a branch of a flat, keyed tree (the label trees). Rows carry foldProps(key)
 * with their path key ("travel/japan"); a branch's rows are the ones whose key starts with its own.
 * Opening commits first and grows the new rows; closing shrinks the rows, then commits.
 */
export const foldProps = (key) => ({ 'data-fold': key });

const rowsUnder = (key) => [...document.querySelectorAll('[data-fold]')].filter((el) => el.dataset.fold.startsWith(`${key}/`));

function animate(el, from, to, ms, easing, fill) {
  el.style.overflow = 'clip';
  const a = el.animate([from, to], { duration: ms, easing, fill });
  a.finished.catch(() => {}).finally(() => (el.style.overflow = ''));
  return a;
}

let folding = false;
function commitFold(commit) {
  folding = true;
  flushSync(commit);
  folding = false;
}

export function toggleFold(key, opening, commit) {
  if (!canAnimate()) return commit();
  if (opening) {
    const before = new Set(rowsUnder(key));
    commitFold(commit);
    for (const el of rowsUnder(key)) {
      if (before.has(el)) continue;
      animate(el, { height: '0px', opacity: 0 }, { height: `${el.offsetHeight}px`, opacity: 1 }, TIMING.fold.enter, EASE.emphasizedDecelerate);
    }
    return;
  }
  const rows = rowsUnder(key);
  if (!rows.length) return commit();
  const anims = rows.map((el) => animate(el, { height: `${el.offsetHeight}px`, opacity: 1 }, { height: '0px', opacity: 0 }, TIMING.fold.exit, EASE.emphasizedAccelerate, 'forwards'));
  Promise.all(anims.map((a) => a.finished)).then(
    () => {
      commitFold(commit);
      anims.forEach((a) => a.cancel());
    },
    () => commit(),
  );
}

/**
 * Rows of such a tree that get another place (a label renamed, another order) slide there instead of jumping, and new
 * ones fade in. ref: the element around the rows. keyBefore(key): the key a row had, when it got a new one.
 * Returns a function to call with a row (or an element in it) that is about to get lower: the rows below it slide up.
 */
export function useRowMotion(ref, keyBefore) {
  const last = useRef([]);
  const tall = useRef(null); // that row: [key, height]
  useLayoutEffect(() => {
    const rows = [...(ref.current?.querySelectorAll('[data-fold]') || [])];
    const before = last.current;
    const keys = (last.current = rows.map((el) => el.dataset.fold));
    const lower = tall.current;
    tall.current = null;
    if (folding || !before.length || !rows.length || (!lower && String(keys) === String(before)) || !canAnimate()) return;
    // Where the rows were follows from their order and heights: measuring them on every render would cost more.
    const had = new Set(before);
    const was = keys.map((k) => (had.has(k) ? k : keyBefore(k)));
    const heights = rows.map((el) => el.offsetHeight);
    const heightOf = new Map(was.map((k, i) => [k, heights[i]]));
    if (lower) heightOf.set(...lower);
    const tops = new Map();
    before.reduce((top, k) => (tops.set(k, top), top + (heightOf.get(k) ?? heights[0])), 0);
    rows.reduce((top, el, i) => {
      const from = tops.has(was[i]) ? { transform: `translateY(${tops.get(was[i]) - top}px)` } : { opacity: 0 };
      if (tops.get(was[i]) !== top) el.animate([from, { transform: 'none', opacity: 1 }], { duration: DUR.medium2, easing: EASE.emphasized });
      return top + heights[i];
    }, 0);
  });
  return useCallback((el) => {
    const row = el.closest('[data-fold]');
    tall.current = [row.dataset.fold, row.offsetHeight];
  }, []);
}

/** Scrolls a row, or an element in it, into view. (While a row slides, the browser sees it where it comes from.) */
export async function showRow(el) {
  await Promise.allSettled(el.closest('[data-fold]').getAnimations().map((a) => a.finished));
  el.scrollIntoView({ block: 'nearest', behavior: canAnimate() ? 'smooth' : 'auto' });
}
