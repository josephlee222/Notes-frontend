// @vitest-environment jsdom
// When a colour is chosen, and when it is only on its way: the whole app is drawn anew for the first.
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import ColorSlider from './ColorSlider';

it('is at its end when it is let go, not with every press of a key that is held down', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const onChange = vi.fn();
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(createElement(ColorSlider, { label: 'Hue', value: 50, max: 100, text: '50', track: 'red, blue', color: 'red', onChange })));
  await act(async () => void document.querySelector('input').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
  expect(onChange.mock.calls.every(([v, done]) => v === 51 && !done)).toBe(true);
  const slider = document.querySelector('.MuiSlider-root');
  slider.getBoundingClientRect = () => ({ left: 0, top: 0, bottom: 48, width: 100, height: 48 });
  await act(async () => void slider.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', clientX: 20, buttons: 1 })));
  await act(async () => void slider.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX: 20 })));
  expect(onChange).toHaveBeenLastCalledWith(20, true);
  await act(async () => root.unmount());
});
