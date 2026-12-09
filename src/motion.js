import { flushSync } from 'react-dom';

const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reducedMotion = () => !!mq?.matches;
// The menu growing out of the navigation rail (Material 3 expressive): it opens on the emphasized
// decelerate curve and closes faster on emphasized accelerate. See RailExpand and NavMenu.
export const RAIL_EXPAND = { enter: 400, exit: 200 };
export const canTransition = () => typeof document !== 'undefined' && !!document.startViewTransition && !reducedMotion();

let pendingLocation = null;
let active = 0;

// Called by the shell once the new route has been committed to the DOM.
export function notifyLocationChanged() {
  const r = pendingLocation;
  pendingLocation = null;
  r?.();
}

export const transitionActive = () => active > 0;

/**
 * Run a navigation inside a View Transition.
 * kind: 'open' | 'close' (container transform), 'forward' | 'back' (shared axis), 'fade' (fade through).
 */
export function navTransition(kind, navigate) {
  if (!canTransition()) {
    navigate();
    return;
  }
  const root = document.documentElement;
  root.dataset.vt = kind;
  active++;
  const vt = document.startViewTransition(
    () =>
      new Promise((resolve) => {
        pendingLocation = resolve;
        navigate();
        setTimeout(resolve, 400); // never hang if the route didn't change
      }),
  );
  vt.finished.finally(() => {
    active--;
    if (!active) delete root.dataset.vt;
  });
}

/** Animate a synchronous React state change (list reorder, insert, remove). */
export function listTransition(update) {
  if (!canTransition() || active || document.visibilityState !== 'visible') {
    update();
    return;
  }
  const root = document.documentElement;
  root.dataset.vt = 'list';
  active++;
  const vt = document.startViewTransition(() => flushSync(update));
  vt.finished.finally(() => {
    active--;
    if (!active) delete root.dataset.vt;
  });
}
