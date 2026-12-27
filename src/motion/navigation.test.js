// Pages are left once, however fast Back, the cross or Esc is pressed again.
import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('react', () => ({ useMemo: (fn) => fn() }));
const nav = vi.fn();
vi.mock('react-router-dom', () => ({ useNavigate: () => nav }));
vi.mock('@mui/material', () => ({ useMediaQuery: () => false }));
let menus = null; // what waits for the menus to be gone, while there are some
vi.mock('../backstack', () => ({ afterModals: (fn) => (menus ? menus.push(fn) : fn()) }));
vi.mock('../components/pane', () => ({ usePane: () => null }));
vi.mock('../searchState', () => ({ placeOf: (s) => s }));
vi.mock('../trail', () => ({ stepsBackTo: () => 0 }));
vi.mock('./transitions', () => ({ navTransition: (_kind, change) => change() }));
const { useMotionNav } = await import('./navigation');

const at = (path, key) => {
  globalThis.location = { pathname: path };
  globalThis.history = { state: { idx: 2, key } };
};
beforeEach(() => nav.mockClear());

it('goes back once when it is pressed twice, before the browser has gone back', () => {
  at('/note/a', 'one');
  const go = useMotionNav();
  go.closeNote('a');
  go.closeNote('a');
  go.back();
  expect(nav.mock.calls).toEqual([[-1]]);
});

it('goes back again from the page behind it', () => {
  at('/tasks', 'two');
  const go = useMotionNav();
  go.back();
  at('/', 'three');
  go.back();
  expect(nav).toHaveBeenCalledTimes(2);
});

it('does not close a note that was left while its text was being stored', () => {
  at('/', 'four');
  useMotionNav().closeNote('a');
  expect(nav).not.toHaveBeenCalled();
});

it('closes a note once the menu it was archived from is gone: going back would close that one only', () => {
  at('/note/a', 'five');
  menus = [];
  useMotionNav().closeNote('a');
  expect(nav).not.toHaveBeenCalled();
  menus.forEach((fn) => fn());
  menus = null;
  expect(nav.mock.calls).toEqual([[-1]]);
});
