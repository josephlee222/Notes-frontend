// @vitest-environment jsdom
// A finger on the slider: what scrolls the page past it, and what sets it.
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import PageSlider from './PageSlider';

let root;
let set;
let end;
const slider = () => document.querySelector('.MuiSlider-root');
const point = (type, x, y, pointerType = 'touch') =>
  act(async () => void slider().dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 5, pointerType, clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1 })));
const values = (fn) => fn.mock.calls.map(([, v]) => v);

beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  set = vi.fn();
  end = vi.fn();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(createElement(PageSlider, { defaultValue: 10, max: 100, onChange: set, onChangeCommitted: end })));
  slider().getBoundingClientRect = () => ({ left: 0, top: 0, bottom: 48, width: 100, height: 48 });
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

it('is set by a tap', async () => {
  await point('pointerdown', 50, 20);
  expect(set).not.toHaveBeenCalled();
  await point('pointerup', 50, 20);
  expect([values(set), values(end)]).toEqual([[50], [50]]);
});
it('follows a finger that goes sideways, wherever it strays then', async () => {
  await point('pointerdown', 50, 20);
  await point('pointermove', 53, 21);
  expect(set).not.toHaveBeenCalled();
  await point('pointermove', 60, 22);
  await point('pointermove', 70, 90);
  await point('pointerup', 70, 90);
  expect([[...new Set(values(set))], values(end)]).toEqual([[60, 70], [70]]);
});
it('stays as it is when the finger scrolls the page', async () => {
  await point('pointerdown', 50, 20);
  await point('pointermove', 52, 45);
  await point('pointercancel', 0, 0);
  await point('pointerdown', 50, 20);
  await point('pointermove', 52, 45); // (at the end of the page there is nothing to scroll)
  await point('pointerup', 80, 60);
  expect([values(set), values(end)]).toEqual([[], []]);
});
it('ends where it is when the browser takes the finger away', async () => {
  await point('pointerdown', 50, 20);
  await point('pointermove', 60, 20);
  await point('pointermove', 70, 20);
  await point('pointercancel', 0, 0);
  expect(values(end)).toEqual([70]);
  await point('pointermove', 90, 20);
  expect(values(set).at(-1)).toBe(70);
});
it('goes on with the first finger when a second one comes', async () => {
  const second = (type, x) => act(async () => void slider().dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 6, pointerType: 'touch', clientX: x, clientY: 20, buttons: type === 'pointerup' ? 0 : 1 })));
  await point('pointerdown', 50, 20);
  await point('pointermove', 60, 20);
  await second('pointerdown', 10);
  await second('pointermove', 20);
  await second('pointerup', 20);
  await point('pointermove', 70, 20);
  await point('pointerup', 70, 20);
  expect([[...new Set(values(set))], values(end)]).toEqual([[60, 70], [70]]);
});
it('lets a pen scroll that the browser tells of as a touch, too', async () => {
  await point('pointerdown', 50, 20, 'pen');
  await act(async () => void slider().dispatchEvent(Object.assign(new Event('touchstart', { bubbles: true }), { changedTouches: [{ identifier: 1, clientX: 50, clientY: 20 }] })));
  await point('pointercancel', 0, 0, 'pen');
  expect(values(set)).toEqual([]);
});
it('goes to where a mouse is pressed at once', async () => {
  await point('pointerdown', 50, 20, 'mouse');
  expect(values(set)).toEqual([50]);
});
