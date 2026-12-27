// The search of the notes list: what is typed and the filters. The list is drawn twice, as a grid and as the narrow list
// beside an open note, and both show the same search, so opening a result and closing it again keep it.
//
// It belongs to one place: a label, a view, or all notes. Another place opened from the menu starts without it, and it is
// forgotten when the list is left for another page (NotesList) and on signing out. It isn't in the address: that would
// draw the whole app again for each letter, and Safari allows only so many changes of it.
import { useEffect, useSyncExternalStore } from 'react';
import { hasFilters, NO_FILTERS } from './components/noteFilters';
import { labelKey } from './noteFields';
import { onSignOut } from './session';

const NONE = { q: '', filters: NO_FILTERS };
let state = { ...NONE, place: '' };
const listeners = new Set();
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
function set(next) {
  state = next;
  listeners.forEach((l) => l());
}

/** The place an address shows (its location.search): a label or a view. '' is all notes. */
export function placeOf(search) {
  const p = new URLSearchParams(search);
  return p.get('tag') ? `tag:${labelKey(p.get('tag'))}` : p.get('view') || '';
}

/** { q, filters } of a place. keep: it takes over the search of the place before. */
export function useSearch(place, keep) {
  const now = useSyncExternalStore(subscribe, () => state);
  const mine = now.place === place;
  useEffect(() => {
    if (!mine) set({ ...(keep ? state : NONE), place });
  }, [mine, place, keep]);
  return mine || keep ? now : NONE;
}
/** patch: { q } or { filters }. */
export const setSearch = (patch) => set({ ...state, ...patch });
export const clearSearch = () => void (searching() && setSearch(NONE));

const searching = () => !!state.q || hasFilters(state.filters);
/** Whether something is typed or a filter is set. */
export const useSearching = () => useSyncExternalStore(subscribe, searching);

onSignOut('search', clearSearch);
