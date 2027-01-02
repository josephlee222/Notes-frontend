// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import GraphMap from './GraphMap';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
afterAll(() => vi.unstubAllGlobals());

let root, onSelect;
beforeEach(async () => {
  SVGElement.prototype.setPointerCapture = () => {};
  root = createRoot(document.body.appendChild(document.createElement('div')));
  onSelect = vi.fn();
  const graph = { nodes: [{ id: 'a', title: 'Alpha', degree: 0 }], edges: [] };
  await act(async () => root.render(createElement(GraphMap, { graph, selected: null, fillFor: () => '#fff', onSelect, onOpen: () => {} })));
});
afterEach(() => act(async () => root.unmount()));
const at = () => document.querySelector('[data-id]').closest('svg').querySelector('g').getAttribute('transform');
const mouse = (type, x, { on = '[data-id]', button = 0, buttons = 0 } = {}) => act(async () => document.querySelector(on).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX: x, clientY: 10, button, buttons })));

it('selects with the left button only', async () => {
  await mouse('pointerdown', 10, { button: 2, buttons: 2 });
  await mouse('pointerup', 10, { button: 2 });
  expect(onSelect).not.toHaveBeenCalled();
  await mouse('pointerdown', 10, { buttons: 1 });
  await mouse('pointerup', 10);
  expect(onSelect).toHaveBeenCalledWith('a');
});

const frame = () => act(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

it('stays where it is once the button is up, also when nobody said so', async () => {
  await frame();
  const before = at();
  await mouse('pointerdown', 10, { buttons: 1 });
  await mouse('pointermove', 300);
  await frame();
  expect(at()).toBe(before);
  await mouse('pointerdown', 10, { buttons: 1 });
  await mouse('pointermove', 300, { buttons: 1 });
  await frame();
  expect(at()).not.toBe(before);
});
