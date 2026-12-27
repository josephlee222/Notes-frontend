import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMediaQuery } from '@mui/material';
import { usePane } from '../components/pane';
import { navTransition } from './transitions';

// From this width the list and the editor sit side by side (Material 3 expanded window class), but not on a phone held
// sideways: next to its camera that leaves the note less room than upright. (The screen's own height is asked for, as
// a keyboard makes the window low too.)
export const SPLIT_QUERY = '(min-width:840px) and (min-device-width:500px) and (min-device-height:500px)';

/**
 * Navigation with the right motion for where you are, so pages don't pick transition kinds themselves.
 *   openNote(note, { from, state, search })  card -> editor (phones), editor pane slides in (wide screens)
 *   closeNote(id, search)                    back to the list the note came from
 *   go(to, kind)                             a section (fade through) or a page deeper/back up (forward/back)
 */
export function useMotionNav() {
  const nav = useNavigate();
  const pane = usePane();
  const wide = useMediaQuery(SPLIT_QUERY);
  return useMemo(() => {
    const back = (fallback = '/') => (history.state?.idx > 0 ? nav(-1) : nav(fallback, { replace: true }));
    return {
      // `note` is the note or just its id.
      openNote(note, { from, state, search = '' } = {}) {
        const id = note.id || note;
        const go = () => nav(`/note/${id}${wide ? search : ''}`, { state });
        if (pane || (wide && location.pathname.startsWith('/note/'))) navTransition('pane-switch', go);
        else if (wide) navTransition('pane-open', go);
        else navTransition('open', go, { note: id, from });
      },
      closeNote(id, search = '') {
        if (pane) navTransition('pane-close', () => nav(`/${search}`));
        else navTransition('close', () => back(), { note: id });
      },
      go(to, kind = 'fade', options) {
        navTransition(kind, () => nav(to, options));
      },
      back(kind = 'back') {
        navTransition(kind, () => back());
      },
    };
  }, [nav, pane, wide]);
}
