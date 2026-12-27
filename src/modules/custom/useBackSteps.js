import { useEffect, useRef } from 'react';
import { canOpen, closedElsewhere, open } from '../../backstack';
import { useLatest } from '../../useLatest';

const AGAIN = 1000; // ms between looks at whether an entry can be added

/**
 * Back goes through the levels of something that does the going back itself, like a module's page with a dialog over it:
 * each time onBack() is called, and `levels` should be one less soon after. There is an entry in the history for each
 * level and one to spare: it may answer with one more level instead ("Discard changes?"), and no entry can be added until
 * the person has done something (see canOpen). `said` is what it told last, with the time it was pressed or typed in
 * (`usedAt`). While it says nothing at all, no entry comes back, so Back leads out of one that hangs.
 */
export function useBackSteps(levels, onBack, said) {
  const latest = useLatest(onBack);
  const entries = useRef([]);
  const timer = useRef(0);
  const want = levels && levels + 1;
  useEffect(() => {
    const mine = entries.current;
    while (mine.length > want) closedElsewhere(mine.pop());
    const fill = () => {
      while (mine.length < want && canOpen(said?.usedAt)) {
        const entry = open(() => {
          clearInterval(timer.current);
          mine.splice(mine.indexOf(entry), 1);
          latest.current();
        });
        mine.push(entry);
      }
      if (mine.length >= want) clearInterval(timer.current);
    };
    timer.current = setInterval(fill, AGAIN);
    fill();
    return () => clearInterval(timer.current);
  }, [want, said, latest]);
  useEffect(() => {
    const mine = entries.current;
    return () => mine.splice(0).reverse().forEach(closedElsewhere);
  }, []);
}
