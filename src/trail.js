// The entries of the browser's history that this page load knows, and which of them shows. backstack.js, which hears of
// every change, keeps it. (What comes before a reload isn't known: the trail starts anew there.)
let trail = [];
let at = 0;
let back = false;

const same = (a, b) => a.key === b.key && a.overlay === b.overlay;

/** entry { key, overlay, path, search } was written: on top of the one that shows (push), or in its place. */
export function wrote(entry, push) {
  back = false;
  if (push && trail.length) at++;
  trail.splice(at, push ? trail.length : 1, entry);
}

/** entry shows again, or one that isn't known. */
export function cameTo(entry) {
  back = true;
  at = trail.findIndex((e) => same(e, entry));
  if (at < 0) [trail, at] = [[entry], 0];
}

/** Whether what shows was reached with Back or Forward (or by closing something with them). */
export const wentBack = () => back;

/** The ids of the overlays whose entries lie under what shows, or are what shows. */
export const overlaysUnder = () => new Set(trail.slice(0, at + 1).map((e) => e.overlay));

/** The lowest of the overlays on top, with only such ones over it, that `usable` is true for: its entry can serve again. */
export function usableOnTop(usable) {
  let id;
  for (let i = at; i >= 0 && trail[i].overlay && usable(trail[i].overlay); i--) id = trail[i].overlay;
  return id;
}

/** How many steps back the last page is that `stop` is true for, going past those that `past` is true for: 0 when
 *  another page comes first. */
export function stepsBackTo(stop, past) {
  for (let i = at - 1; i >= 0; i--) {
    if (stop(trail[i])) return at - i;
    if (!past(trail[i])) return 0;
  }
  return 0;
}

const leaving = new Set();
/** fn() runs just before another page shows, while this one is still there to be looked at. */
export function beforeLeaving(fn) {
  leaving.add(fn);
  return () => leaving.delete(fn);
}
export const leave = () => leaving.forEach((fn) => fn());
