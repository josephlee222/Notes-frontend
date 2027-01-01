import { describe, expect, it, vi } from 'vitest';
import { api } from '../api';
import { Asks, standing, withAsk } from './packageAsks';

vi.mock('../api', () => ({ api: vi.fn() }));

const ask = { ask: 'a1', id: 'water', name: 'Water', version: '1.0.0', state: 'waiting', answer: '', asked_at: '2026-12-30T08:00:00Z', decided_at: null, seen: false };
const at = (asked, more) => standing({ version: '1.1.0', code: null, installed: null, asked, ...more });

describe('what the window of a package says to somebody who can’t install it', () => {
  it('is how to get it', () => {
    expect(at(null)).toEqual({ main: 'Ask the admin' });
    expect(at(undefined)).toEqual({ text: 'An admin can install it in Admin › Features.' }); // (a server that doesn't know of asking)
  });
  it('is what they asked for before', () => {
    expect(at(ask, { version: '1.0.0' })).toEqual({ text: 'You asked for this on Dec 30, 2026. It waits for an admin.', back: true });
    expect(at(ask)).toEqual({ text: 'You asked for version 1.0.0 on Dec 30, 2026. Asking again puts this one in its place.', main: 'Ask for this one' });
    const decided = { ...ask, decided_at: '2027-01-02T08:00:00Z' };
    expect(at({ ...decided, state: 'declined', answer: 'Not before March' })).toEqual({ text: 'An admin declined version 1.0.0.', quote: 'Not before March', main: 'Ask again' });
    expect(at({ ...decided, state: 'installed' })).toEqual({ text: 'An admin installed version 1.0.0 on Jan 2, 2027.', main: 'Ask the admin' });
  });
  it('is that it runs already, and then there is nothing to ask for', () => {
    expect(at(null, { code: 'older', installed: { version: '2.0.0' } })).toEqual({ text: 'This is older than 2.0.0, which is installed now.' });
    expect(at({ ...ask, version: '1.1.0' }, { code: 'same_version', installed: { version: '1.1.0' } })).toEqual({ text: 'This version is installed already.' });
  });
});

it('a new request takes the place of the one for the same module', () => {
  const list = withAsk([{ ...ask, ask: 'b', id: 'kanban' }, ask], { ...ask, ask: 'a2', version: '1.1.0' });
  expect(list.map((a) => a.ask)).toEqual(['a2', 'b']);
  expect(withAsk(undefined, ask)).toEqual([ask]);
});

it('the zip goes up with what was written', async () => {
  api.mockResolvedValue({ result: { asked: ask } });
  expect(await Asks.ask('module-maker', new Blob(['PK']), 'For January')).toEqual(ask);
  const [path, { method, form }] = api.mock.calls.at(-1);
  expect([method, path, form.get('words'), form.get('file').size]).toEqual(['POST', '/api/ext/module-maker/packages/ask', 'For January', 2]);
});
