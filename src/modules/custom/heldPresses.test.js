import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { holdPresses } from './heldPresses';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function setup() {
  const target = new EventTarget();
  const end = holdPresses(target);
  target.addEventListener('click', (e) => !e.defaultPrevented && heard());
  const heard = vi.fn();
  /** A press after so long, and how many counted by now. */
  const press = (ms) => {
    vi.advanceTimersByTime(ms);
    target.dispatchEvent(new Event('pointerdown'));
    target.dispatchEvent(new Event('click', { cancelable: true }));
    return heard.mock.calls.length;
  };
  return { press, end };
}

it('takes no press before the question can have been seen', () => {
  const { press } = setup();
  expect([press(0), press(450), press(310)]).toEqual([0, 0, 1]);
  expect(press(1)).toBe(2); // (from then on all of them)
});
it('waits for who presses on and on', () => {
  const { press } = setup();
  expect([200, 200, 200, 200, 200, 310].map(press)).toEqual([0, 0, 0, 0, 0, 1]);
});
it('ends with the question', () => {
  const { press, end } = setup();
  end();
  expect(press(0)).toBe(1);
});
