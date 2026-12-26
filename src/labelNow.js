// Labels that were renamed or deleted in this window, for what still has the old name: the address of the page, those
// the Back button brings up, and the rows of a list of labels, which go from their old place to the new one.
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { renamePage } from './backstack';
import { getLabelPrefs } from './labels';
import { hasLabel, isUnder, labelKey, listNow, movedLabel } from './notes';
import { onSignOut } from './session';

let gone = []; // [from, to], to: null when it was deleted
const subs = new Set();
const set = (next) => {
  gone = next;
  subs.forEach((f) => f());
};
const subscribe = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const labelGone = (from, to) => set([...gone, [from, to]]);
onSignOut('labelNow', () => set([]));

/** The key a label had before the last change here. */
export function keyBefore(key) {
  const [from, to] = gone.at(-1) || [];
  return to ? labelKey(movedLabel(key, to, from)) : key;
}

// What a label in an address is called by now; null: nothing any more. One that is in use (again) is itself.
function nameNow(label) {
  const now = gone.reduce((l, [from, to]) => (to ? l && movedLabel(l, from, to) : l && labelKey(l) === labelKey(from) ? null : l), label);
  if (now === label || getLabelPrefs().extra.some((l) => isUnder(l, label)) || listNow('notes')?.some((n) => hasLabel(n, label))) return label;
  return now;
}
/** The label a page is about, from its address. */
export function useLabelNow(label) {
  useSyncExternalStore(subscribe, () => gone);
  return label && nameNow(label);
}

/** Keeps the address in step with that. A page whose label was deleted shows all notes. */
export function useLabelAddress() {
  const loc = useLocation();
  const nav = useNavigate();
  const params = new URLSearchParams(loc.search);
  const label = params.get('tag');
  const now = useLabelNow(label);
  useLayoutEffect(() => {
    if (now === label) return;
    if (now) params.set('tag', now);
    else params.delete('tag');
    renamePage(() => nav({ pathname: loc.pathname, search: params.toString().replaceAll('+', '%20') }, { replace: true, state: loc.state }));
  }); // (nothing to do, most of the time)
}
