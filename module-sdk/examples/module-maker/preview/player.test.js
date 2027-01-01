import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { makePlayer } from './player.js';

// As much of a page as the player needs: frames that say what the test has them say.
let listeners;
let box;
let player;
beforeEach(() => {
  vi.useFakeTimers();
  listeners = new Set();
  box = { frames: [], append: (frame) => box.frames.push(frame) };
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('addEventListener', (_, fn) => listeners.add(fn));
  vi.stubGlobal('removeEventListener', (_, fn) => listeners.delete(fn));
  vi.stubGlobal('document', {
    visibilityState: 'visible',
    activeElement: null,
    createElement: () => {
      const told = [];
      const frame = { told, style: {}, contentWindow: { postMessage: (m) => told.push(m) }, setAttribute: (name, value) => (frame[name] = value), focus: () => (document.activeElement = frame), remove: () => (box.frames = box.frames.filter((f) => f !== frame)) };
      return frame;
    },
  });
});
afterEach(() => {
  player?.dispose();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const RUN = { key: 'a', scripts: [], styles: [], pictures: {}, entry: 'page.js', lang: 'en', title: 'Water', label: 'Water', module: { id: 'water' }, slot: { type: 'page', title: 'Water' }, granted: [], open: ['draft'], template: '' };
function setup(more = {}) {
  const logged = [];
  player = makePlayer({ box, runner: '/runner.js', onLog: (rows) => logged.push(...rows), onPlace: vi.fn(), words: { endless: 'x' }, host: () => ({ theme: { mode: 'dark' }, context: {}, answer: async () => null, ui: {}, ...more }) });
  return logged;
}
const say = (frame, maker, more) => [...listeners].forEach((fn) => fn({ source: frame.contentWindow, data: { maker, ...more } }));
const asked = (frame, maker) => frame.told.filter((m) => m.maker === maker);
/** Starts one, as far as its first screen. */
async function begin(run = RUN, options) {
  player.play(run, options);
  await vi.advanceTimersByTimeAsync(0);
  const frame = box.frames.at(-1);
  say(frame, 'ready');
  return frame;
}

it('shows it once it has drawn', async () => {
  setup();
  expect(player.state.phase).toBe('idle');
  const frame = await begin();
  expect(player.state.phase).toBe('starting');
  expect(frame.style.opacity).toBe(0);
  expect(frame.sandbox).toBe('allow-scripts allow-forms');
  expect(frame.srcdoc).toContain('color-scheme:dark');
  expect(asked(frame, 'run')[0]).toMatchObject({ entry: 'page.js', back: null, words: { endless: 'x' } });
  say(frame, 'drawn');
  expect(player.state).toMatchObject({ phase: 'shown', page: 1 });
  expect(frame.style.opacity).toBe('');
});

it('puts the new one in the place of the old one, where that was', async () => {
  setup();
  const first = await begin();
  say(first, 'drawn');
  player.play({ ...RUN, key: 'b' });
  await vi.advanceTimersByTimeAsync(0);
  expect(asked(first, 'leave')).toEqual([{ maker: 'leave', open: ['draft'] }]);
  expect(box.frames).toEqual([first]); // (it says where it is first)
  const kept = { at: [{ name: 'main' }, { name: 'book' }], scroll: 40 };
  say(first, 'kept', kept);
  await vi.advanceTimersByTimeAsync(0);
  const second = box.frames.at(-1);
  say(second, 'ready');
  expect(asked(second, 'run')[0].back).toEqual(kept);
  expect(player.state.phase).toBe('shown');
  expect(box.frames).toEqual([first, second]);
  say(second, 'drawn');
  expect(box.frames).toEqual([second]);
  expect(player.state.page).toBe(2);
});

it('goes on with the last good one when the new one does not start', async () => {
  setup();
  const first = await begin();
  say(first, 'drawn');
  const second = await begin({ ...RUN, key: 'b' }, { back: null });
  say(second, 'failed', { text: 'Nope', at: { file: 'main.js', line: 2 } });
  expect(box.frames).toEqual([first]);
  expect(player.state).toMatchObject({ phase: 'shown', failed: { text: 'Nope', at: { file: 'main.js', line: 2 } } });
  const third = await begin({ ...RUN, key: 'c' }, { back: null });
  say(third, 'drawn');
  expect(player.state.failed).toBe(null);
});

it('says that it did not start when there is none before it', async () => {
  setup();
  say(await begin(), 'failed', { text: 'Nope' });
  expect(player.state).toMatchObject({ phase: 'failed', failed: { text: 'Nope' } });
  expect(box.frames).toEqual([]);
  // (Nor one that never says anything.)
  player.play(RUN);
  await vi.advanceTimersByTimeAsync(13_000);
  expect(player.state.phase).toBe('failed');
});

it('takes only the newest of several that start', async () => {
  setup();
  const first = await begin();
  const second = await begin({ ...RUN, key: 'b' });
  expect(box.frames).toEqual([second]);
  say(first, 'drawn');
  expect(player.state.phase).toBe('starting');
});

it('notices when it does not answer any more', async () => {
  setup();
  const frame = await begin();
  say(frame, 'drawn');
  await vi.advanceTimersByTimeAsync(2500);
  expect(asked(frame, 'ping').length).toBeGreaterThan(1);
  say(frame, 'pong');
  await vi.advanceTimersByTimeAsync(2500);
  expect(player.state.phase).toBe('shown');
  await vi.advanceTimersByTimeAsync(3000);
  expect(player.state.phase).toBe('stuck');
  say(frame, 'pong'); // (it only took long)
  expect(player.state.phase).toBe('shown');
  await vi.advanceTimersByTimeAsync(6000);
  player.stop();
  expect(player.state.phase).toBe('stopped');
  expect(box.frames).toEqual([]);
});

it('does not ask while nobody sees it', async () => {
  setup();
  const frame = await begin();
  say(frame, 'drawn');
  player.pause(true);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(asked(frame, 'ping')).toEqual([]);
  expect(player.state.phase).toBe('shown');
});

it('passes on what it says, and hears no others', async () => {
  const logged = setup();
  const frame = await begin();
  say(frame, 'log', { rows: [{ level: 'log', text: 'hi' }] });
  say({ contentWindow: {} }, 'log', { rows: [{ level: 'log', text: 'not me' }] });
  expect(logged.map((r) => r.text)).toEqual(['hi']);
});

it('knows an action that closed without anything to show', async () => {
  const close = vi.fn();
  setup({ ui: { close, fit: (h) => Math.min(h, 300) } });
  const frame = await begin({ ...RUN, slot: { type: 'note_action', title: 'Pin' } });
  const ask = async (method, params) => {
    [...listeners].forEach((fn) => fn({ source: frame.contentWindow, data: { jsonrpc: '2.0', id: 1, method, params } }));
    await vi.advanceTimersByTimeAsync(0);
  };
  await ask('ui.close');
  expect(close).toHaveBeenLastCalledWith(true);
  say(frame, 'drawn');
  await ask('ui.resize', { height: 900 });
  expect(player.state.height).toBe(300);
  await ask('ui.close');
  expect(close).toHaveBeenLastCalledWith(false);
});
it('tells of the data while somebody looks at it, also after it started again', async () => {
  const told = [];
  setup();
  player.dispose();
  player = makePlayer({ box, runner: '/runner.js', onLog: () => {}, onData: (what) => told.push(what), words: {}, host: () => ({ theme: {}, context: {}, answer: async () => null, ui: {} }) });
  const first = await begin();
  player.data(true);
  say(first, 'data', { values: { glasses: 1 } }); // (it only starts: what stands there is from the one before)
  expect(told).toEqual([]);
  say(first, 'drawn');
  player.data(true);
  expect(asked(first, 'data')).toEqual([{ maker: 'data', on: true }]);
  say(first, 'data', { values: { glasses: 2 }, all: true });
  expect(told).toEqual([{ values: { glasses: 2 }, all: true }]);
  const second = await begin({ ...RUN, key: 'b' }, { back: null });
  say(second, 'drawn');
  expect(asked(second, 'data')).toEqual([{ maker: 'data', on: true }]);
  player.data(false);
  expect(asked(second, 'data').at(-1)).toEqual({ maker: 'data', on: false });
});
it('changes its data, and gets all of one', async () => {
  setup();
  expect(await player.ask('books')).toBe(undefined);
  const frame = await begin();
  say(frame, 'drawn');
  player.setData('glasses', 5);
  player.resetData('glasses');
  expect(frame.told.slice(-2)).toEqual([{ maker: 'set', name: 'glasses', value: 5 }, { maker: 'reset', name: 'glasses' }]);
  const books = player.ask('books');
  const name = player.ask('name');
  say(frame, 'value', { name: 'books', value: [1, 2] });
  expect(await books).toEqual([1, 2]);
  player.stop();
  expect(await name).toBe(undefined); // (it goes without having answered)
});
it('tells what runs, also before it can be seen', async () => {
  const ran = vi.fn();
  player = makePlayer({ box, runner: '/runner.js', onLog: () => {}, onRan: ran, words: {}, host: () => ({ theme: {}, context: {}, answer: async () => null, ui: {} }) });
  const run = { ...RUN, count: 3 };
  const frame = await begin(run);
  expect(asked(frame, 'run')[0].count).toBe(3);
  say(frame, 'ran', { rows: [[0, 1]], pressed: [] });
  say(frame, 'drawn');
  say(frame, 'ran', { rows: [], pressed: ['add'] });
  expect(ran.mock.calls).toEqual([[[[0, 1]], [], run], [[], ['add'], run]]);
});
