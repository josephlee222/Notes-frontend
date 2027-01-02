// The accent colour while a finger drags it: what shows it on this page follows at once. The whole app is drawn anew for every
// colour, so it gets it a few times a second, and at the end.
import { useSyncExternalStore } from 'react';
import { useTheme } from '@mui/material';
import { getAppearance, setAppearance, useAppearance } from '../../appearance';
import { colorsOf } from '../../palette';
import { spaced } from './spaced';

let dragged = null;
const subs = new Set();
const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
function drag(accent) {
  dragged = accent;
  subs.forEach((fn) => fn());
}
const give = spaced((accent) => {
  setAppearance({ accent });
  if (dragged === accent) drag(null);
}, 250);

const shown = () => dragged ?? getAppearance().accent;
export const useShownAccent = () => {
  useAppearance();
  return useSyncExternalStore(subscribe, shown);
};
/** done: this is the end of it, or it is no dragging. */
export function setAccent(accent, done) {
  drag(accent);
  if (done) give.now(accent);
  else give(accent);
}

// (Two places need the same ones, for every step of a finger.)
let last = {};
function colorsFor(accent, mode, tinted, black) {
  const key = [accent, mode, tinted, black].join();
  if (last.key !== key) last = { key, colors: colorsOf({ mode, accent, tinted, black }) };
  return last.colors;
}
/** All colours that the shown accent makes, with what else is chosen. */
export function useShownColors() {
  const { tinted, black } = useAppearance();
  return colorsFor(useShownAccent(), useTheme().palette.mode, tinted, black);
}
