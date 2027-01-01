// For the tests of the parts only: a screen with some of them, as in a module, over data of its own. The test file mocks 'notes-sdk' itself (vi.mock has to stand there).
import { vi } from 'vitest';

/** await show({ data: { glasses: 3 }, parts: [part('slider', 'one', { … })], given }) : { el, data, world, view(name), update(), said }. The data of the fields is made from what it starts with. */
export async function makeShow() {
  const { begin, canChange, data, isThere } = await import('../data.js');
  const { makeScreen } = await import('../screen.js');
  const { now } = await import('../now.js');
  await import('./more.js');
  const kindOf = (start) => (Array.isArray(start) ? (start[0] && typeof start[0] === 'object' ? 'records' : 'list') : { number: 'number', boolean: 'yesno' }[typeof start] || 'text');
  return function show({ data: starts = {}, parts, around = {} }) {
    begin(Object.fromEntries(Object.entries(starts).map(([name, start]) => [name, { kind: kindOf(start), start, keep: 'open', ...(kindOf(start) === 'records' && { fields: {} }) }])));
    now.given = undefined;
    const views = new Map();
    const world = { data, canChange, isThere, file: (path) => path, listens: () => false, press: vi.fn(), edited: vi.fn(), happened: vi.fn(), open: vi.fn(), set: new Map(), changed: (name) => world.set.get(name), made: (name, one) => views.set(name, one.view), ...around };
    const screen = makeScreen(parts, world);
    document.body.replaceChildren(screen.el);
    return { ...screen, data, world, view: (name) => views.get(name), heard: () => world.edited.mock.calls.map(([, value]) => value), told: () => world.happened.mock.calls.map(([part, kind, given]) => [part.name, kind, ...given]) };
  };
}
export const part = (type, name, props = {}, parts) => ({ type, name, props, ...(parts && { parts }) });
