import { useTransitionHold } from '../motion';

// Longest a transition waits for a page's code; past this the page appears when it arrives.
const MAX_CODE_WAIT = 1200;

// Rendered while a lazy page's code is on its way: holds the page transition (see lazyPage.jsx).
export default function CodeWaiting() {
  useTransitionHold(true, MAX_CODE_WAIT);
  return null;
}
