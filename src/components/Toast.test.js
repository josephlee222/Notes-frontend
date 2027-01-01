// @vitest-environment jsdom
// How long a message stays: for who is here a moment, and for who went to another window until they are back.
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('./shell', () => ({ useShell: () => ({ rail: false }) }));
const { default: Toast } = await import('./Toast');

let root;
let onClose;
const pass = (ms) => act(async () => void vi.advanceTimersByTime(ms));
/** The window loses the focus, or has it again. */
const goes = (what, isHere) => act(async () => {
  document.hasFocus = () => isHere;
  window.dispatchEvent(new Event(what));
  vi.advanceTimersByTime(1);
});
beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  onClose = vi.fn();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(createElement(Toast, { msg: { text: 'Archived', action: { label: 'Undo', onClick() {} }, key: 1 }, onClose })));
});
afterEach(async () => {
  await act(async () => root.unmount());
  delete document.hasFocus;
  document.body.replaceChildren();
  vi.useRealTimers();
});

it('goes after a moment', async () => {
  await pass(4900);
  expect(onClose).not.toHaveBeenCalled();
  await pass(200);
  expect(onClose).toHaveBeenCalledTimes(1);
});
it('waits for who is in another window', async () => {
  await goes('blur', false);
  await pass(60_000);
  expect(onClose).not.toHaveBeenCalled();
  await goes('focus', true);
  await pass(5100);
  expect(onClose).toHaveBeenCalledTimes(1);
});
it('goes also when the focus is in the frame of a module now', async () => {
  const frame = document.body.appendChild(document.createElement('iframe'));
  frame.tabIndex = 0;
  frame.focus();
  await goes('blur', false);
  await pass(5100);
  expect(onClose).toHaveBeenCalledTimes(1);
});
