// A module can have the app ask something at any moment, and may have a button of its own just where the app's will be: then the second press of a
// double one would be the answer. So no press counts until the person can have seen the question.
import { useEffect } from 'react';

const TO_SEE = 600; // ms, longer than between the two presses of a double one
const PRESSING_ON = 300; // ms after the last press, for who doesn't stop at that
const FIRST = { capture: true }; // before the button hears of it

/** Presses in `target` do nothing for a moment. Gives what ends it. */
export function holdPresses(target = window) {
  const seenAt = Date.now() + TO_SEE;
  const stop = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const end = () => {
    clearTimeout(timer);
    target.removeEventListener('click', stop, FIRST);
    target.removeEventListener('pointerdown', again, FIRST);
  };
  let timer = setTimeout(end, TO_SEE);
  const again = () => {
    clearTimeout(timer);
    timer = setTimeout(end, Math.max(seenAt - Date.now(), PRESSING_ON));
  };
  target.addEventListener('click', stop, FIRST);
  target.addEventListener('pointerdown', again, FIRST);
  return end;
}

/** For a question, from when it is `shown` (each time that this is something else). ref: where it is, when it doesn't lie over everything. */
export function useHeldPresses(shown, ref) {
  useEffect(() => (shown ? holdPresses(ref?.current) : undefined), [shown, ref]);
}
