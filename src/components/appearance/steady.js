import { flushSync } from 'react-dom';

/** For a choice that makes what is above it taller, such as the text size: `el` stays where it is on the screen, under the finger.
 *  (Without one, the page was closed before the choice could count.) */
export function steady(el, change) {
  if (!el) return change();
  const top = () => el.getBoundingClientRect().top;
  const before = top();
  flushSync(change);
  const box = el.closest('.MuiDialogContent-root');
  if (box) box.scrollTop += top() - before;
}
