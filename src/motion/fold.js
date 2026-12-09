import { flushSync } from 'react-dom';
import { canAnimate } from './transitions';
import { EASE, TIMING } from './tokens';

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

export function toggleFold(key, opening, commit) {
  if (!canAnimate()) return commit();
  if (opening) {
    const before = new Set(rowsUnder(key));
    flushSync(commit);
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
      flushSync(commit);
      anims.forEach((a) => a.cancel());
    },
    () => commit(),
  );
}
