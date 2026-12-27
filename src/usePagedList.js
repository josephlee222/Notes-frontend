import { useEffect, useState } from 'react';
import { useOnline } from './hooks';
import { NOTHING, pagedList } from './pagedList';
import { useLatest } from './useLatest';

/**
 * pagedList() for a component: [state, list]. It starts anew when `key` changes, which says what `load` asks for, and
 * tries again by itself when the connection is back. wait: ms before it asks, while someone types.
 */
export function usePagedList(key, load, wait) {
  const [state, setState] = useState(NOTHING);
  const [list] = useState(() => pagedList(setState));
  const latest = useLatest({ load, wait, failed: !!state.error && !state.items });
  useEffect(() => {
    list.find(latest.current.load, latest.current.wait);
    return list.stop;
  }, [key, list, latest]);
  const online = useOnline();
  useEffect(() => {
    if (online && latest.current.failed) list.again();
  }, [online, list, latest]);
  return [state, list];
}
