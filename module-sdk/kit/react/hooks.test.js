import { act, createElement, StrictMode } from 'react';
import { afterAll, beforeEach, expect, it, vi } from 'vitest';

// The hooks and the app bar in a real React, with a made-up app at the other end of the real SDK. What is drawn here is nothing, so next to nothing of a
// browser is enough.
const hears = new Set();
const app = { asked: [], context: {}, answers: {}, bar: null };
const tell = (data) => hears.forEach((fn) => fn({ source: app, data: { jsonrpc: '2.0', ...data } }));
app.postMessage = async ({ id, method, params }) => {
  if (method === 'bar.set') app.bar = params;
  else app.asked.push([method, params]);
  try {
    const answer = method === 'host.hello' ? { slot: { type: 'page' }, context: app.context, bar: true } : await app.answers[method]?.(params);
    tell({ id, result: answer ?? null });
  } catch (code) {
    tell({ id, error: { message: 'no', data: code.code ? code : { code } } });
  }
};
const node = () => ({ nodeType: 1, tagName: 'DIV', namespaceURI: 'http://www.w3.org/1999/xhtml', addEventListener() {}, removeEventListener() {}, appendChild() {}, removeChild() {}, append() {}, remove() {}, setAttribute() {}, getAttribute: () => null, textContent: '', style: { setProperty() {} }, dataset: {}, scrollTop: 0, scrollTo() {}, hasAttribute: () => false, isConnected: true });
const added = []; // to <body>, one after the other
const body = { ...node(), append: (one) => added.push(Object.assign(one, { parentNode: body })) };
const page = { ...node(), nodeType: 9, documentElement: node(), scrollingElement: node(), body, visibilityState: 'visible', createElement: node, querySelector: () => null, querySelectorAll: () => [] };
vi.stubGlobal('document', page);
vi.stubGlobal('window', { parent: app, document: page, HTMLIFrameElement: class {}, addEventListener: (type, fn) => type === 'message' && hears.add(fn), removeEventListener() {} });
vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '0ms' }));
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
afterAll(() => vi.unstubAllGlobals());

const { createRoot } = await import('react-dom/client');
const { connect } = await import('../../notes-sdk.js');
const { goBack, openPage, TopBar, useBlock, useLoad, useNote, useNotes, useStored, useToday } = await import('./index.js');
const { say } = await import('../elements.js');
const { drawBar } = await import('./bar.js');
const { show, shown } = await import('./feedback.js');
const { openPages } = await import('./stack.js');
const { Hosts } = await import('./hosts.jsx');

const soon = (ms = 5) => act(() => new Promise((done) => setTimeout(done, ms)));
/** Use a hook: { now: what it gives, again(props) }. */
async function use(hook, props) {
  const it = { now: null, again: (next) => act(async () => root.render(createElement(Part, next))) };
  const Part = (given) => {
    it.now = hook(given);
    return null;
  };
  const root = createRoot({ ...node(), ownerDocument: page });
  await it.again(props);
  await soon();
  return it;
}
const refused = (code, more) => Promise.reject(Object.assign({ code }, more));

beforeEach(async () => {
  Object.assign(app, { asked: [], answers: {}, context: {} });
  await connect();
});

it('show nothing of what was there before when something else can’t be had', async () => {
  let fails = false;
  const list = await use(({ label }) => useLoad(() => (fails ? refused('rate_limited') : label), [label]), { label: 'Home' });
  expect([list.now.data, list.now.loading]).toEqual(['Home', false]);
  fails = true;
  await act(async () => list.now.reload());
  expect([list.now.data, list.now.loading, list.now.error.code]).toEqual(['Home', false, 'rate_limited']); // (what is there stays)
  await list.again({ label: 'Work' });
  await soon();
  expect([list.now.data, list.now.loading, list.now.error.code]).toEqual([undefined, true, 'rate_limited']);
  fails = false;
  await list.again({ label: 'Home' });
  await soon();
  expect([list.now.data, list.now.loading, list.now.error]).toEqual(['Home', false, null]);
});

it('try again by themselves when there was no connection, and only then', async () => {
  let fails = 'network';
  let asked = 0;
  const list = await use(({ of }) => useLoad(() => (asked++, fails ? refused(fails) : 'there'), [of]), { of: 'a' });
  expect([list.now.data, list.now.error.code, asked]).toEqual([undefined, 'network', 1]);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const later = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));
  await act(async () => list.now.reload());
  await later(11_000);
  expect(asked).toBe(3);
  fails = '';
  await later(20_000);
  expect([list.now.data, list.now.error, asked]).toEqual(['there', null, 4]);
  fails = 'locked';
  await act(async () => list.now.reload());
  await later(200_000);
  expect([list.now.data, list.now.error.code, asked]).toEqual(['there', 'locked', 5]);
  fails = 'network';
  await act(async () => list.now.reload());
  await later(100_000);
  asked = 0;
  await list.again({ of: 'b' }); // (something else: soon again, however long it took with the one before)
  await later(3_100);
  expect(asked).toBe(2);
  vi.useRealTimers();
});

it('leave out an answer that comes too late', async () => {
  const answers = {};
  const list = await use(({ q }) => useLoad(() => new Promise((done) => (answers[q] = done)), [q]), { q: 'a' });
  await list.again({ q: 'ab' });
  answers.ab('of ab');
  await soon();
  answers.a('of a');
  await soon();
  expect(list.now.data).toBe('of ab');
});

it('give one and the same list while there is none, for effects that depend on it', async () => {
  app.answers['notes.list'] = () => new Promise(() => {});
  const list = await use(() => useNotes());
  const { notes } = list.now;
  await list.again();
  expect(list.now.notes).toBe(notes);
});

it('follow the panel to another note, and say so when that can’t be read', async () => {
  app.answers['notes.get'] = ({ id }) => (id === 'b' ? refused('http_404') : { note: { id, tags: ['x'], updated_at: '1' } });
  app.context = { note: { id: 'a', updated_at: '1' } };
  await connect();
  const here = await use(() => useNote());
  expect([here.now.note.id, here.now.loading]).toEqual(['a', false]);
  await act(async () => tell({ method: 'host.context', params: { note: { id: 'b', updated_at: '1' } } }));
  await soon();
  expect([here.now.note, here.now.loading, here.now.error.code]).toEqual([null, true, 'http_404']);
  await act(async () => tell({ method: 'host.context', params: { note: { id: 'c', updated_at: '1' } } }));
  await soon();
  expect([here.now.note.id, here.now.loading, here.now.error]).toEqual(['c', false, null]);
});

it('have no note where there is none yet', async () => {
  const none = await use(({ id }) => useNote(id), {});
  expect([none.now.note, none.now.loading]).toEqual([null, false]);
  app.answers['notes.get'] = ({ id }) => ({ note: { id, updated_at: '1' } });
  await none.again({ id: 'a' });
  await soon();
  expect([none.now.note.id, none.now.loading]).toEqual(['a', false]);
});

it('show what was changed in a note that someone else shared: its time stays as it was', async () => {
  let tags = ['x'];
  app.answers['notes.get'] = ({ id }) => ({ note: { id, tags, updated_at: '1' } });
  app.answers['notes.update'] = (fields) => ({ note: { id: 'a', tags: (tags = fields.tags), updated_at: '1' } });
  const here = await use(() => useNote('a'));
  await act(async () => here.now.change((note) => ({ tags: [...note.tags, 'y'] })));
  expect(here.now.note.tags).toEqual(['x', 'y']);
  tags = ['z']; // (on another device)
  await act(async () => here.now.reload());
  expect(here.now.note.tags).toEqual(['z']);
});

it('say that something isn’t saved only when it isn’t', async () => {
  app.answers['storage.get'] = () => ({ value: null, updated_at: null });
  const kept = await use(() => useStored('settings', { sort: 'a' }));
  expect(kept.now.loading).toBe(false);
  app.answers['storage.get'] = () => refused('network');
  await act(async () => kept.now.reload());
  expect([kept.now.error.code, shown().snack]).toEqual(['network', null]);
  app.answers['storage.set'] = () => refused('storage_full');
  await act(async () => kept.now.set({ sort: 'b' }));
  await soon(700);
  expect(shown().snack.props.text).toMatch('There is no room left');
  const { id } = shown().snack;
  await act(async () => kept.now.set({ sort: 'c' })); // (nothing tries that again by itself: so each time)
  await soon(700);
  expect([shown().snack.id > id, kept.now.error.code]).toEqual([true, 'storage_full']);
});

it('go on with a block when someone else made the same change', async () => {
  app.context = { code: 'a', editable: true };
  await connect();
  const block = await use(() => useBlock());
  let refuse;
  app.answers['block.update'] = () => new Promise((_, no) => (refuse = no));
  await act(async () => block.now.change((code) => `${code.replace('x', '')}x`));
  expect(block.now.code).toBe('ax');
  await act(async () => refuse({ code: 'conflict' }));
  app.answers['block.update'] = () => null;
  await act(async () => tell({ method: 'host.context', params: { code: 'ax', editable: true } }));
  await soon();
  await act(async () => block.now.change((code) => `${code}y`));
  await soon();
  expect(app.asked.at(-1)).toEqual(['block.update', { code: 'axy', was: 'ax' }]);
});

it('let go of a question with a mistake in it, and keep the page', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const root = createRoot({ ...node(), ownerDocument: page });
  await act(async () => root.render(createElement(Hosts)));
  const asked = show(() => {
    throw new Error('a mistake');
  });
  await soon();
  expect([await asked, shown().snack.props.text]).toEqual([null, 'Something went wrong']);
  await act(async () => root.unmount());
  vi.restoreAllMocks();
});

it('are heard by screen readers after a dialog, which hides from them what was on the page before it', async () => {
  say('one');
  const line = added.at(-1);
  await soon(150);
  say('two');
  await soon(150);
  expect([added.at(-1) === line, line.textContent]).toEqual([true, 'two']);
  line.getAttribute = (name) => (name === 'aria-hidden' ? 'true' : null);
  say('three');
  await soon(150);
  expect([added.at(-1) === line, added.at(-1).textContent]).toEqual([false, 'three']);
});

it('have the app bar of the page that is open, whichever is drawn again', async () => {
  const Bars = ({ first, second }) => [first && createElement(TopBar, { key: 1, title: first }), second && createElement(TopBar, { key: 2, title: second })];
  const root = createRoot({ ...node(), ownerDocument: page });
  const draw = async (what) => {
    await act(async () => root.render(createElement(Bars, what)));
    return [app.bar.title, app.bar.depth];
  };
  expect(await draw({ first: 'One' })).toEqual(['One', 0]);
  expect(await draw({ first: 'One', second: 'Two' })).toEqual(['Two', 0]);
  expect(await draw({ first: 'One again', second: 'Two' })).toEqual(['Two', 0]);
  expect(await draw({ first: 'One again' })).toEqual(['One again', 0]);
  openPage('other');
  expect(await draw({})).toEqual([undefined, 1]); // (the way back, also without a <TopBar>)
  goBack();
  drawBar();
  expect(app.bar.depth).toBe(0);
});
it('opens a page alone over the first one', () => {
  const names = () => openPages().map(({ name }) => name);
  openPage('list');
  openPage('one', { id: 1 });
  openPage('work', { id: 2 }, { alone: true });
  expect(names()).toEqual([null, 'work']);
  goBack();
  expect(names()).toEqual([null]);
});

it('say once that something isn’t saved, however often it is tried', async () => {
  app.answers['storage.get'] = () => ({ value: null, updated_at: null });
  app.answers['storage.set'] = () => refused('network');
  const kept = await use(() => useStored('often', { sort: 'a' }));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await act(async () => kept.now.set({ sort: 'b' }));
  await act(() => vi.advanceTimersByTimeAsync(1000));
  const said = shown().snack.id;
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(app.asked.filter(([method]) => method === 'storage.set').length).toBeGreaterThan(3);
  expect([shown().snack.id, kept.now.saving]).toEqual([said, true]);
  vi.useRealTimers();
});

it('make several changes to a note one after the other, each on the one before', async () => {
  let tags = ['x'];
  app.answers['notes.get'] = ({ id }) => ({ note: { id, tags, updated_at: '1' } });
  app.answers['notes.update'] = (fields) => ({ note: { id: 'a', tags: (tags = fields.tags), updated_at: '1' } }); // (someone else's note keeps its time)
  const here = await use(() => useNote('a'));
  const { change } = here.now;
  await act(async () => Promise.all([change((note) => ({ tags: [...note.tags, 'y'] })), change((note) => ({ tags: [...note.tags, 'z'] }))]));
  expect([tags, here.now.note.tags]).toEqual([['x', 'y', 'z'], ['x', 'y', 'z']]);
});

it('know when it has become another day', async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 30, 23, 59), toFake: ['setInterval', 'clearInterval', 'Date'] });
  const [day, late] = [await use(() => useToday()), await use(() => useToday({ endsAt: 4 }))];
  expect([day.now, late.now]).toEqual(['2026-12-30', '2026-12-30']);
  await act(() => vi.advanceTimersByTimeAsync(3 * 60_000));
  expect([day.now, late.now]).toEqual(['2026-12-31', '2026-12-30']);
  const asked = await use(useToday, { endsAt: 0 });
  await asked.again({ endsAt: 4 }); // (a setting that was read only now)
  expect(asked.now).toBe('2026-12-30');
  vi.useRealTimers();
});

it('stop when they are taken off the page, and ask no more often in StrictMode', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let asked = 0;
  const Part = () => (useLoad(() => (asked++, refused('network'))), null);
  const root = createRoot({ ...node(), ownerDocument: page });
  await act(async () => root.render(createElement(StrictMode, null, createElement(Part))));
  expect(asked).toBe(2);
  await act(() => vi.advanceTimersByTimeAsync(3_100));
  expect(asked).toBe(3);
  await act(async () => root.unmount());
  await act(() => vi.advanceTimersByTimeAsync(200_000));
  expect([asked, vi.getTimerCount()]).toEqual([3, 0]);
  vi.useRealTimers();
});
