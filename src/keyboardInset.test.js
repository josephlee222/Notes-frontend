// What an on-screen keyboard leaves of the page, where the browser doesn't resize the page for it (iPhone and iPad).
import { afterEach, expect, test, vi } from 'vitest';
import { installKeyboardInset, keyboardInset } from './keyboardInset';

afterEach(() => vi.unstubAllGlobals());

test('the covered height, and how far the page was moved up', () => {
  const style = new Map();
  const heard = {};
  const vv = { height: 800, offsetTop: 0, addEventListener: (type, fn) => (heard[type] = fn) };
  vi.stubGlobal('window', { innerHeight: 800, visualViewport: vv });
  vi.stubGlobal('document', { documentElement: { style: { setProperty: (k, v) => style.set(k, v), removeProperty: (k) => style.delete(k) } } });
  vi.stubGlobal('requestAnimationFrame', (fn) => (fn(), 0));
  installKeyboardInset();
  const now = (height, offsetTop, type = 'resize') => {
    Object.assign(vv, { height, offsetTop });
    heard[type]();
    return Object.fromEntries(style);
  };
  expect(now(740, 0)).toEqual({}); // the browser's own bars
  expect(now(500, 0)).toEqual({ '--kb-inset': '300px' });
  expect(keyboardInset()).toBe(300);
  expect(now(500, 120, 'scroll')).toEqual({ '--kb-inset': '180px', '--kb-top': '120px' }); // moved up to show the field
  expect(now(500, 300, 'scroll')).toEqual({ '--kb-top': '300px' });
  expect(now(800, 0)).toEqual({});
  expect(keyboardInset()).toBe(0);
});
