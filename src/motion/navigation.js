import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMediaQuery } from '@mui/material';
import { afterModals } from '../backstack';
import { usePane } from '../components/pane';
import { placeOf } from '../searchState';
import { stepsBackTo } from '../trail';
import { navTransition } from './transitions';

// From this width the list and the editor sit side by side (Material 3 expanded window class), but not on a phone held
// sideways: next to its camera that leaves the note less room than upright. (The screen's own height is asked for, as
// a keyboard makes the window low too.)
export const SPLIT_QUERY = '(min-width:840px) and (min-device-width:500px) and (min-device-height:500px)';

// Going back takes the browser a moment. A second press within it (a double click on the cross, Esc twice) would go back once
// more, past the list or out of the app. So a page is left only once.
const TWICE = 1000;
let left = { at: -TWICE };
function leaves() {
  const [key, at] = [history.state?.key, performance.now()];
  if (left.key === key && at - left.at < TWICE) return false;
  left = { key, at };
  return true;
}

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
        // (search=1 only says where the caret goes when the list comes up.)
        const go = () => nav(`/note/${id}${wide ? search.replace(/([?&])search=1(&|$)/, '$1').replace(/[?&]$/, '') : ''}`, { state });
        if (pane || (wide && location.pathname.startsWith('/note/'))) navTransition('pane-switch', go);
        else if (wide) navTransition('pane-open', go);
        else navTransition('open', go, { note: id, from });
      },
      // (With a menu or window still on its way out, going back would only be taken for closing that one.)
      closeNote: (id, search = '') => afterModals(() => {
        // (It may have been left already, while its text was being stored.)
        if (!location.pathname.includes(encodeURIComponent(id)) || !leaves()) return;
        if (!pane) {
          navTransition('close', () => back(), { note: id });
          return;
        }
        // Back to where the list was, past the notes opened from it since: it comes up as it was left, and the history
        // doesn't grow. A note that was opened from elsewhere gives its place to the list.
        const steps = stepsBackTo((e) => e.path === '/' && placeOf(e.search) === placeOf(search), (e) => e.path.startsWith('/note/'));
        navTransition('pane-close', () => (steps ? nav(-steps) : nav(`/${search}`, { replace: true })));
      }),
      go(to, kind = 'fade', options) {
        navTransition(kind, () => nav(to, options));
      },
      back(kind = 'back') {
        if (leaves()) navTransition(kind, () => back());
      },
    };
  }, [nav, pane, wide]);
}
