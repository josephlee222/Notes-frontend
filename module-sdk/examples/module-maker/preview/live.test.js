import { expect, it, vi } from 'vitest';
import { makeLive } from './live.js';

it('knows what is there, and what changed since it was told last', () => {
  const live = makeLive();
  const heard = vi.fn();
  live.onChange(heard);
  live.take({ values: { glasses: 2, name: 'Mia' }, all: true });
  expect(live.state).toMatchObject({ values: { glasses: 2, name: 'Mia' }, turns: {} });
  live.take({ values: { glasses: 3 } });
  live.take({ values: { glasses: 3, name: 'Mia' } });
  live.take({ values: { glasses: 4 } });
  expect(live.state).toEqual({ values: { glasses: 4, name: 'Mia' }, more: {}, turns: { glasses: 2 }, was: { glasses: 3 } });
  expect(heard).toHaveBeenCalledTimes(4);
});
it('after a new start has only what is there now', () => {
  const live = makeLive();
  live.take({ values: { glasses: 2, old: 1 }, more: { old: 300 }, all: true });
  live.take({ values: { glasses: 5 }, all: true });
  expect(live.state).toMatchObject({ values: { glasses: 5 }, more: {}, turns: { glasses: 1 } });
  expect(live.state.values).not.toHaveProperty('old');
});
it('says how long a list is for as long as it is cut', () => {
  const live = makeLive();
  live.take({ values: { a: [1], b: [2] }, more: { a: 300, b: 200 }, all: true });
  live.take({ values: { a: [1, 2] } });
  expect(live.state.more).toEqual({ b: 200 });
});
it('does not point at what somebody set by hand, but at what came of it', () => {
  const live = makeLive();
  live.take({ values: { glasses: 2, left: 6 }, all: true });
  live.mine('glasses', 5);
  live.take({ values: { glasses: 5, left: 3 } });
  expect(live.state.turns).toEqual({ left: 1 });
  live.take({ values: { glasses: 6 } });
  live.take({ values: { glasses: 5 } });
  expect(live.state).toMatchObject({ turns: { left: 1, glasses: 2 }, was: { left: 6, glasses: 6 } });
  live.mine('glasses', 9);
  live.take({ values: { glasses: 9 } });
  expect(live.state.was).toEqual({ left: 6 });
});
