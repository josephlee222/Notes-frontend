// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { openMenu } from './menu.js';

Element.prototype.animate ??= () => ({ finished: Promise.resolve(), cancel: () => {}, onfinish: null });
const rightClick = (node) => {
  const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
  node.dispatchEvent(e);
  return e.defaultPrevented ? 'ours' : 'the browser’s';
};

it('keeps the browser’s menu away, but not from a field', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
  const field = document.createElement('input');
  openMenu(document.body, [{ label: 'Duplicate', onPick: () => {} }, { custom: () => field }]);
  const row = document.querySelector('[role="menuitem"]');
  expect(rightClick(row)).toBe('ours');
  expect(row.isConnected).toBe(true);
  expect(rightClick(field)).toBe('the browser’s');
  vi.unstubAllGlobals();
});
