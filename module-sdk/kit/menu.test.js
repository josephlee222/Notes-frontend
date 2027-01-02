// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { openMenu } from './menu.js';

Element.prototype.animate ??= () => ({ finished: Promise.resolve(), cancel: () => {}, onfinish: null });
const rightClick = (node) => {
  const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
  node.dispatchEvent(e);
  return e.defaultPrevented ? 'ours' : 'the browser’s';
};

it('keeps the browser’s menu away, but not from a field or a link', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
  const fields = document.createElement('div');
  fields.innerHTML = '<input><p contenteditable="true">Text</p><a href="/a.pdf">File</a>';
  openMenu(document.body, [{ label: 'Duplicate', onPick: () => {} }, { custom: () => fields }]);
  const row = document.querySelector('[role="menuitem"]');
  expect(rightClick(row)).toBe('ours');
  expect(row.isConnected).toBe(true);
  for (const field of fields.children) expect(rightClick(field)).toBe('the browser’s');
  vi.unstubAllGlobals();
});
