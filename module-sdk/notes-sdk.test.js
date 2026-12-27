import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The app's side of the messages, as far as a code block's text goes.
let sdk;
let hears;
const sent = [];
const host = { postMessage: (msg) => sent.push(msg) };
const tell = (data) => hears({ source: host, data: { jsonrpc: '2.0', ...data } });
const shows = (code) => tell({ method: 'host.context', params: { code, editable: true } });
const answer = (i, error) => tell({ id: sent[i].id, ...(error ? { error: { message: 'No', data: { code: error } } } : { result: null }) });

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('window', { parent: host, addEventListener: (type, fn) => type === 'message' && (hears = fn) });
  sent.length = 0;
  vi.resetModules();
  sdk = await import('./notes-sdk.js');
  shows('A');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const said = () => sdk.context().code;

describe('a code block’s text', () => {
  it('is the newest one while older ones come back', () => {
    for (const code of ['B', 'C']) sdk.block.update(code);
    expect(sent.map((m) => m.params)).toEqual([{ code: 'B', was: 'A' }, { code: 'C', was: 'B' }]);
    shows('B');
    expect(said()).toBe('C');
    shows('C');
    expect(said()).toBe('C');
  });
  it('is not taken for someone else’s when a third change brings the first one back', () => {
    const heard = [];
    for (const code of ['B', 'A', 'B']) sdk.block.update(code);
    sdk.onContext(({ code }) => heard.push(code));
    for (const code of ['B', 'A', 'B']) shows(code);
    expect(heard).toEqual(['B', 'B', 'B', 'B']);
    shows('A');
    expect(said()).toBe('A');
  });
  it('is someone else’s when it isn’t one of ours, or ours was long ago', () => {
    sdk.block.update('B');
    shows('X');
    expect(said()).toBe('X');
    for (const code of ['Y', 'Z']) sdk.block.update(code);
    vi.advanceTimersByTime(11_000);
    shows('Y');
    expect(said()).toBe('Y');
  });
  it('goes back when the app doesn’t take it, and only that one is forgotten', async () => {
    for (const code of ['B', 'A']) sdk.block.update(code);
    const last = sdk.block.update('B').catch((e) => e.code);
    answer(2, 'conflict');
    expect(await last).toBe('conflict');
    expect(said()).toBe('A');
    shows('B');
    expect(said()).toBe('A');
  });
});

it('asks the app to scroll, whatever it answers', async () => {
  const done = sdk.ui.reveal({ getBoundingClientRect: () => ({ top: 5, bottom: 9, left: 1 }) });
  expect(sent.at(-1)).toMatchObject({ method: 'ui.reveal', params: { top: 5, bottom: 9 } });
  answer(sent.length - 1, 'whatever');
  expect(await done).toBe(undefined);
});
