// The version that this module was packed in last, which the first page keeps with its card.
import { useEffect, useSyncExternalStore } from 'react';
import { index } from '../state/store.js';
import { useProject } from '../state/useProject.jsx';

/** '1.2.0', or undefined while it was never packed. */
export function usePacked() {
  const { key } = useProject();
  const { value } = useSyncExternalStore(index.onChange, () => index.state);
  useEffect(() => {
    if (!index.ready) index.load().catch(() => {});
  }, []);
  return value?.[key]?.packed;
}
