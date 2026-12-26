// Labels that were renamed or deleted in this window, for what still has the old name: the address of the page, those
// the Back button brings up, and the rows of a list of labels, which go from their old place to the new one.
import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { renamePage } from './backstack';
import { getLabelPrefs } from './labels';
import { hasLabel, isUnder, labelKey, listNow, movedLabel } from './notes';
import { onSignOut } from './session';

let gone = []; // [from, to], to: null when it was deleted
// How many of those a page's address went through, by the page's key in the history: each counts once, or "Work" that
// became "Work/Old" would go on to "Work/Old/Old". What isn't here is older than all of them.
const passed = new Map();
export const upToDate = (page) => passed.set(page, gone.length);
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
onSignOut('labelNow', () => {
  passed.clear();
  set([]);
});

/** The key a label had before the last change here. */
export function keyBefore(key) {
  const [from, to] = gone.at(-1) || [];
  return to ? labelKey(movedLabel(key, to, from)) : key;
}

// What a label is called now that had this name before the changes from number `since` on; null: nothing any more. One
// that is in use (again) is itself.
function nameNow(label, since) {
  const now = gone.slice(since).reduce((l, [from, to]) => (to ? l && movedLabel(l, from, to) : l && labelKey(l) === labelKey(from) ? null : l), label);
  if (now === label || getLabelPrefs().extra.some((l) => isUnder(l, label)) || listNow('notes')?.some((n) => hasLabel(n, label))) return label;
  return now;
}
export const labelOn = (page, label) => label && nameNow(label, passed.get(page) ?? 0);
const useGone = () => useSyncExternalStore(subscribe, () => gone);

/** The label a page is about, from its address. */
export function useLabelNow(label) {
  useGone();
  return labelOn(useLocation().key, label);
}
/** The same for one that a component keeps in its state. */
export function useKeptLabel(label) {
  const { length } = useGone();
  const [kept, setKept] = useState({ label, since: length });
  if (kept.label !== label) setKept({ label, since: length });
  return label && nameNow(label, kept.label === label ? kept.since : length);
}

/** Keeps the address in step with that. A page whose label was deleted shows all notes. */
export function useLabelAddress() {
  const loc = useLocation();
  const nav = useNavigate();
  const params = new URLSearchParams(loc.search);
  const label = params.get('tag');
  // A page that was just opened has the names of now. (One the Back button brings up can be from before a reload.)
  if (useNavigationType() !== 'POP' && !passed.has(loc.key)) upToDate(loc.key);
  const now = useLabelNow(label);
  useLayoutEffect(() => {
    if (now === label) return void upToDate(loc.key);
    if (now) params.set('tag', now);
    else params.delete('tag');
    renamePage(() => nav({ pathname: loc.pathname, search: params.toString().replaceAll('+', '%20') }, { replace: true, state: loc.state }));
  }); // (nothing to do, most of the time)
}
