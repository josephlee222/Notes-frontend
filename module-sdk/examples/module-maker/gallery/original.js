// What something of one's own in the gallery was shared from, when that is still here.
import { useEffect, useSyncExternalStore } from 'react';
import { changePart, parts } from '../state/parts.js';
import { index, noteShared } from '../state/store.js';
import { sharePart } from './sharePart.js';
import { shareModule } from './sharing.js';

const OF = {
  module: { store: index, share: shareModule, note: noteShared },
  part: { store: parts, share: sharePart, note: (key, shared) => changePart(key, { shared }) },
};
/** { share(): shares it again, note(shared): see sharing.js }, or nothing. */
export function useOriginal({ id, kind, mine }) {
  const { store, share, note } = OF[kind] || OF.module; // (one of a kind that isn't known here was not shared from here)
  const all = useSyncExternalStore(store.onChange, () => store.value);
  useEffect(() => void (mine && !store.ready && store.load().catch(() => {})), [mine, store]);
  const key = mine && Object.keys(all).find((one) => all[one].shared?.id === id);
  return key ? { share: () => share(key), note: (shared) => note(key, shared) } : undefined;
}
