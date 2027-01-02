// Where a page is scrolled to when it comes on, on phones: there every page scrolls the window.
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

vi.mock('react-dom', () => ({ flushSync: (fn) => fn() }));

let onScroll;
let notifyLocationChanged;
let layoutTransition;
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
  ({ notifyLocationChanged, layoutTransition } = await import('./transitions'));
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

// Settings > Appearance: light or dark (motion.css has what it looks like, by the name on the page).
it('fades over to other colours where the browser can, and changes them at once where not', async () => {
  const seen = [];
  const change = () => seen.push(root.dataset.vt);
  const root = (document.documentElement = Object.assign(new EventTarget(), { dataset: {} }));
  layoutTransition('theme', change);
  expect(seen).toEqual([undefined]);

  let end;
  document.startViewTransition = (update) => {
    seen.push(`old: ${root.dataset.vt}`); // (named before its picture is taken: nothing gets a layer of its own)
    update();
    return { ready: Promise.resolve(), finished: new Promise((resolve) => (end = resolve)) };
  };
  layoutTransition('theme', change);
  layoutTransition('theme', change); // a second press meanwhile
  expect(seen.slice(1)).toEqual(['old: theme', 'theme', 'theme']);
  end();
  await new Promise((resolve) => setTimeout(resolve));
  expect(root.dataset).toEqual({});
  delete document.startViewTransition;
});

it('a press ends that, and goes to what is under it', async () => {
  const root = (document.documentElement = Object.assign(new EventTarget(), { dataset: {} }));
  const clicks = [];
  const [button, other] = ['', 'other '].map((name) => {
    const el = Object.assign(new EventTarget(), { contains: (o) => o === el, parentElement: null });
    el.addEventListener('click', (e) => clicks.push(`${name}${e.clientX} ${root.dataset.vt}`));
    return el;
  });
  class MouseEvent extends Event {
    constructor(type, { clientX, clientY }) {
      super(type);
      Object.assign(this, { clientX, clientY });
    }
  }
  vi.stubGlobal('MouseEvent', MouseEvent);
  document.elementFromPoint = (x) => (x > 99 ? other : x > 9 ? button : null);
  const ends = [];
  document.startViewTransition = (update) => {
    update();
    let end;
    const finished = new Promise((resolve) => ends.push((end = resolve)));
    return { ready: Promise.resolve(), finished, skipTransition: () => end() };
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve));
  const click = (x) => (root.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: 1 })), settle());
  const press = (x) => root.dispatchEvent(new MouseEvent('pointerdown', { clientX: x, clientY: 1 }));
  const fade = () => layoutTransition('theme', () => {});

  fade();
  await click(10); // the press that began it gets here last
  press(10);
  await settle();
  expect(root.dataset).toEqual({});
  await click(10); // the finger is up when it is over already
  await click(10); // and a later one is no business of this
  expect(clicks).toEqual(['10 undefined']);
  // One that became a scroll, with no click. The next time it still counts once.
  fade();
  press(10);
  await settle();
  fade();
  press(10);
  await click(11);
  fade();
  ends.at(-1)();
  await settle();
  await click(12); // (nothing was pressed while it went on)
  expect(clicks.slice(1)).toEqual(['11 undefined']);
  // Pressed on one thing and let go over another: a click on neither.
  fade();
  press(10);
  await click(100);
  expect(clicks.length).toBe(2);
  delete document.startViewTransition;
});
