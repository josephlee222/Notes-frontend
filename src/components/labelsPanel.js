// Whether the Labels panel is docked open beside the rail (remembered across reloads), shared by every
// component that shows or toggles it.
import { useSyncExternalStore } from 'react';

const PANEL_KEY = 'notes.labelsPanel';
let panelOpen = localStorage.getItem(PANEL_KEY) === '1';
const panelSubs = new Set();

export const setDocked = (v) => {
  panelOpen = v;
  localStorage.setItem(PANEL_KEY, v ? '1' : '0');
  panelSubs.forEach((f) => f());
};

export const useLabelsPanel = () =>
  useSyncExternalStore(
    (f) => {
      panelSubs.add(f);
      return () => panelSubs.delete(f);
    },
    () => panelOpen,
  );

export const isDocked = () => panelOpen;
