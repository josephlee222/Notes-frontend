// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { pressable } from './tools.js';

const made = (html) => Object.assign(document.createElement('div'), { innerHTML: html });
const key = (node, name) => node.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

it('makes a button of what can be pressed, and nothing of what can\'t', () => {
  const node = made('<p>Snow Country</p>');
  const run = vi.fn();
  const turn = pressable(node, run);
  turn(false);
  expect([node.getAttribute('role'), node.hasAttribute('tabindex')]).toEqual([null, false]);
  node.click();
  turn(true);
  expect([node.getAttribute('role'), node.tabIndex, node.getAttribute('aria-label')]).toEqual(['button', 0, null]);
  node.click();
  key(node, 'Enter');
  key(node, ' ');
  expect(run).toHaveBeenCalledTimes(3);
});
it('makes no button around other buttons: screen readers leave out what is in one', () => {
  const node = made('<label><input type="checkbox"><span>Snow Country</span></label><p>175 pages</p><button>Delete</button>');
  const run = vi.fn();
  const turn = pressable(node, run);
  turn(true);
  expect([node.getAttribute('role'), node.tabIndex, node.getAttribute('aria-label')]).toEqual(['group', 0, 'Snow Country 175 pages']);
  node.querySelector('button').click();
  key(node.querySelector('button'), 'Enter');
  expect(run).not.toHaveBeenCalled();
  key(node, 'Enter');
  expect(run).toHaveBeenCalledTimes(1);
  node.querySelector('p').textContent = '180 pages';
  turn(true);
  expect(node.getAttribute('aria-label')).toBe('Snow Country 180 pages');
  node.innerHTML = '<p>Kitchen</p>';
  turn(true);
  expect([node.getAttribute('role'), node.getAttribute('aria-label')]).toEqual(['button', null]);
});
