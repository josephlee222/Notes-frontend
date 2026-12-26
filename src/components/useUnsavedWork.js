import { useEffect } from 'react';
import { useBackToClose } from '../backstack';
import { useLatest } from '../useLatest';

/**
 * For a window with work in it that exists nowhere else yet (a recording, a drawing), so it can't be lost by leaving:
 *
 *   asks    whether Back should ask first: there is something, and the question isn't on screen already
 *   ask     shows the question
 *   keep    called when the window goes without one (the page under it was left by a notification or a shortcut, the note
 *           was locked elsewhere): it saves what there is, if there is something
 */
export function useUnsavedWork({ open, asks, ask, keep }) {
  // Back closes a window whatever it answers (see backstack.js), so while there is something to lose it has a step of its own.
  useBackToClose(open && asks, ask);
  const latest = useLatest({ asks, keep });
  useEffect(() => {
    if (!open) return undefined;
    const onUnload = (e) => {
      if (!latest.current.asks) return;
      e.preventDefault();
      e.returnValue = ''; // older engines need it set
    };
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      // eslint-disable-next-line react-hooks/exhaustive-deps -- what it is by then is what counts
      latest.current.keep();
    };
  }, [open, latest]);
}
