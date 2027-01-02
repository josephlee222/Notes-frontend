// A font that was tapped and isn't here yet. It is put on when it comes, also when its list or the whole page was closed
// meanwhile, but not when something else was chosen since: another font, Reset or Undo.
import { useSyncExternalStore } from 'react';

let awaited = {}; // by what it is the font of, as in appearance.js: { font: { id }, noteFont: { id } }
const subs = new Set();
const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
function become(next) {
  awaited = next;
  subs.forEach((fn) => fn());
}

/** The id of the one that is waited for. */
export const useAwaited = (of) => useSyncExternalStore(subscribe, () => awaited[of]?.id);
/** Waits for a font, and for no other any more. Returns what ends that, and says whether this one is still wanted then. */
export function awaitFont(of, id) {
  const mine = { id };
  become({ ...awaited, [of]: mine });
  return () => {
    if (awaited[of] !== mine) return false;
    become({ ...awaited, [of]: undefined });
    return true;
  };
}
export const forgetFonts = () => become({});
