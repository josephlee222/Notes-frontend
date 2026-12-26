// What is typed while the checklist goes and another editor comes (see onListGone in Editor.jsx).
import { expect, it } from 'vitest';
import { keepKeys } from './keepKeys';

const LIST = {};
const PAGE = {};
const NEXT = {};
let on = null;
globalThis.document = { activeElement: LIST, body: PAGE };
globalThis.window = { addEventListener: (_, fn) => (on = fn), removeEventListener: () => (on = null) };

// Presses the keys with the focus there; gives back which of them the page did not get.
const type = (at, keys, more) => {
  document.activeElement = at;
  return keys.filter((key) => {
    let stopped = 0;
    on?.({ key, ...more, preventDefault: () => stopped++, stopPropagation: () => stopped++ });
    return stopped === 2;
  });
};

it('keeps what is typed until the next field has the focus, and the page gets none of it', () => {
  const stop = keepKeys('jumps');
  expect(type(LIST, [' '])).toEqual([' ']); // the field that goes has the focus for a moment still
  expect(type(PAGE, ['n', 'o', 'x', 'Backspace'])).toEqual(['n', 'o', 'x', 'Backspace']);
  expect(type(PAGE, ['Shift', 'Enter'])).toEqual([]);
  expect(type(PAGE, ['z'], { ctrlKey: true })).toEqual([]);
  expect(type(NEXT, ['w'])).toEqual([]);
  expect(stop()).toBe('jumps no');
  expect(type(PAGE, ['n'])).toEqual([]);
});
