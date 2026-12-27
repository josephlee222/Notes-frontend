// Where a page is scrolled to when it comes on, on phones: there every page scrolls the window.
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

vi.mock('react-dom', () => ({ flushSync: (fn) => fn() }));

let onScroll;
let notifyLocationChanged;
const scroll = (y) => {
  window.scrollY = y;
  onScroll({ target: document });
};
const go = (path, key, pop) => {
  Object.assign(location, { pathname: path });
  Object.assign(history, { state: { idx: 0, key } });
  notifyLocationChanged(pop);
};
beforeAll(async () => {
  vi.stubGlobal('window', { scrollY: 0, addEventListener() {}, scrollTo: (_x, y) => scroll(y) });
  vi.stubGlobal('document', { addEventListener: (_type, fn) => (onScroll = fn), querySelector: () => null });
  vi.stubGlobal('location', { pathname: '/' });
  vi.stubGlobal('history', { state: { idx: 0, key: 'list' } });
  ({ notifyLocationChanged } = await import('./transitions'));
});
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => {
  go('/', `list-${Math.random()}`, false);
  window.scrollY = 0;
});

it('puts a page back where it was left', () => {
  go('/', 'a', false);
  scroll(700);
  go('/note/1', 'b', false);
  expect(window.scrollY).toBe(0);
  scroll(300);
  go('/', 'a', true);
  expect(window.scrollY).toBe(700);
});

it('shows a list that was never scrolled from its top, not where the note was', () => {
  go('/', 'c', false);
  go('/note/1', 'd', false);
  scroll(300);
  go('/', 'c', true);
  expect(window.scrollY).toBe(0);
});
