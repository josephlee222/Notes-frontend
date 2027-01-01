// Ties the blocks on the page to what the preview says that runs (../preview/trace.js). What draws it is only fetched once somebody wants to see it.
import { useEffect, useRef } from 'react';
import { useTrace } from '../preview/store.js';

/** board: a ref to what makeBoard() gave; now: a list that is another one once the blocks were put in anew. Gives { inSight(ids), show(id) } for ../logic/RunsAway.jsx. */
export function useLights({ board, name, projectKey, now }) {
  const trace = useTrace(projectKey);
  const lights = useRef(null);
  useEffect(() => {
    if (!trace) return undefined;
    const file = `${name}.js`;
    let stop = null;
    let gone = false;
    import('./editor/lights.js').then(
      ({ makeLights }) => {
        if (gone) return;
        const made = makeLights(board.current.ws);
        const show = () => made.show({ lit: trace.state.lit.get(file), ran: trace.state.ran.get(file) });
        lights.current = { ...made, again: show };
        stop = trace.onChange(show);
        show();
      },
      () => {}, // (Without it there is the list beside the preview.)
    );
    return () => {
      gone = true;
      stop?.();
      lights.current?.dispose();
      lights.current = null;
    };
  }, [trace, board, name]);
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- (just for those)
  useEffect(() => lights.current?.again(), now);
  return {
    inSight: (ids) => lights.current?.inSight(ids) ?? true,
    show: (id) => board.current.reveal(id),
  };
}
