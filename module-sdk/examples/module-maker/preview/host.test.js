import { describe, expect, it, vi } from 'vitest';
import { connectModule, SERVER_METHODS as REAL_METHODS } from '../../../../src/modules/custom/bridge.js';
import { makeHost, SERVER_METHODS } from './host.js';

// (The app's bridge forgets its uploads when somebody signs out. Nobody does here.)
vi.mock('../../../../src/session', () => ({ onSignOut: () => {} }));
vi.mock('../../../../src/fonts/load', () => ({ fontCss: async (id) => (id ? `the files of ${id}` : '') }));

const MODULE = { id: 'kanban', name: 'Kanban', version: '1.0.0' };
const PNG = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])], { type: 'image/png' });
const later = () => new Promise((done) => setTimeout(done, 2));

/** A frame that isn't one: what the host says to it is in `sent`, and say(message) is what it says. */
function fake(connect, { slot = { type: 'page', title: 'Board' }, granted = ['notes.read', 'storage'], ui: more = {}, acted = true, context, theme = { mode: 'light' } } = {}) {
  const sent = [];
  const win = { postMessage: (message) => sent.push(structuredClone(message)) };
  const frame = { contentWindow: win };
  let hear = null;
  const target = { addEventListener: (_, fn) => (hear = fn), removeEventListener: () => (hear = null) };
  const done = [];
  const note = (name, answer) => (...args) => (done.push([name, ...args.map((a) => (a instanceof Blob ? `blob ${a.type}` : a))]), answer?.(...args));
  const ui = { toast: note('toast'), openNote: note('openNote'), navigate: note('navigate'), saveFile: note('saveFile', () => 'saved'), ...Object.fromEntries(Object.entries(more).map(([name, answer]) => [name, note(name, answer)])) };
  const answer = async (method, params) => {
    if (params.id === 'gone') throw Object.assign(new Error('There is no such note'), { code: 'not_found', data: { code: 'not_found', id: 'gone' } });
    return { method, params };
  };
  const host = connect({ frame, module: MODULE, slot, context, theme, granted, features: ['tasks'], answer, upload: async (file) => ({ id: 'p', url: '/p.png', name: file.name }), ui, acted: () => acted, target });
  return { host, sent, done, frame, win, say: async (data, source = win) => (hear?.({ source, data }), later()) };
}
const ours = (o) => makeHost({ ...o, language: 'en', font: async () => ({ css: 'the files of inter' }) });
const real = ({ answer, upload, ...o }) => connectModule({ ...o, speaks: () => 'en', call: async (...args) => ({ result: await answer(...args) }), upload: async (file) => ({ result: await upload(file) }) });

const BLOCK = { slot: { type: 'codeblock', title: 'Water', language: 'water' }, context: { code: 'a: 1', language: 'water', editable: true }, granted: ['notes.write'] };
const updates = { update: (code, was) => { if (was !== 'a: 1') throw Object.assign(new Error('The block changed'), { code: 'conflict' }); } };
// Everything that a module may say, and some of what it may not.
const TALKS = {
  'a page': [{ theme: { mode: 'light', fontId: 'inter' }, ui: { bar: () => {}, barSearch: () => {} } }, [
    ['host.hello'],
    ['host.font'],
    ['notes.list', { limit: 5 }],
    ['notes.list'],
    ['notes.get', { id: 'gone' }],
    ['notes.create', { title: 'x' }],
    ['labels.list'],
    ['labels.rename', { from: 'a', to: 'b' }],
    ['storage.set', { key: 'data', value: { a: 1 } }],
    ['storage.get', { key: 'data' }],
    ['files.delete', {}],
    ['constructor'],
    ['__proto__'],
    ['ui.toast', { message: '  Hello ' }],
    ['ui.toast', { message: ' ' }],
    ['ui.toast', { message: 'long '.repeat(80) }],
    ['ui.toast'],
    ['ui.openNote', { id: 'abc' }],
    ['ui.openNote', { id: '../x' }],
    ['ui.navigate', { to: '/settings' }],
    ['ui.navigate', { to: '//evil.example' }],
    ['ui.navigate', { to: '/new' }],
    ['ui.navigate', { to: '/%6eew/' }],
    ['ui.resize', { height: 100.2 }],
    ['ui.resize', { height: -1 }],
    ['ui.reveal', { top: 1, bottom: 20 }],
    ['ui.reveal', { top: 9, bottom: 2 }],
    ['ui.close'],
    ['ui.saveFile', { file: PNG, name: 'my cat' }],
    ['ui.saveFile', { file: PNG, name: 'again' }],
    ['ui.saveFile', { file: new Blob(['<svg>']), name: 'x' }],
    ['ui.openNote', { id: 'abc' }],
    ['uploads.add', { file: PNG }],
    ['uploads.again', { name: 'x' }],
    ['packages.offer', { file: PNG }],
    ['gallery.list', { kind: 'deck' }],
    ['gallery.share', { title: 'Translations' }],
    ['gallery.report', { id: 'a' }],
    ['permissions.ask', { names: ['storage', 'notes.read'] }],
    ['permissions.ask', { names: ['storage', 'labels.read'] }],
    ['permissions.ask', { names: [] }],
    ['permissions.ask', { names: 'storage' }],
    ['permissions.ask'],
    ['bar.set', { title: 'Hi', depth: 1, actions: [{ id: 'a', label: 'A', icon: 'add' }] }],
    ['bar.set', { title: 5, actions: 'no' }],
    ['bar.set'],
    ['bar.search'],
    ['block.update', { code: 'a', was: 'b' }],
  ]],
  'a page that may do everything': [{ granted: ['notes.read', 'notes.write', 'labels.read', 'storage', 'uploads', 'gallery'] }, [
    ['gallery.list', { kind: 'deck' }],
    ['gallery.get', { id: 'gone' }],
    ['gallery.take', { id: 'a' }],
    ['gallery.remove', { id: 'a' }],
    ['notes.create', { title: 'x' }],
    ['notes.update', { id: 'gone', title: 'y' }],
    ['labels.list'],
    ['ui.navigate', { to: '/new' }],
    ['uploads.add', { file: PNG, name: 'cat' }],
    ['uploads.add', { file: new Blob(['no']) }],
    ['uploads.again', { name: 'x' }],
    ['bar.set', { title: 'Hi' }],
  ]],
  'a page that nobody pressed in': [{ acted: false, granted: ['notes.write', 'gallery'] }, [
    ['gallery.take', { id: 'a' }],
    ['gallery.remove', { id: 'a' }],
    ['ui.openNote', { id: 'abc' }],
    ['ui.navigate', { to: '/settings' }],
    ['ui.navigate', { to: '/new' }],
    ['ui.saveFile', { file: PNG }],
    ['ui.reveal', { top: 1, bottom: 2 }],
    ['ui.toast', { message: 'still' }],
  ]],
  'a block': [{ ...BLOCK, ui: { ...updates, draft: () => {}, resize: (h) => Math.min(h, 50) } }, [
    ['host.hello'],
    ['host.font'],
    ['ui.resize', { height: 400 }],
    ['block.update', { code: 'a: 2\r\nb', was: 'a: 1' }],
    ['block.update', { code: 'a: 2', was: 'other' }],
    ['block.update', { code: 5, was: 'a: 1' }],
    ['block.update'],
    ['block.draft', { text: 'typed', code: 'a: 3\r\n', was: 'a: 1' }],
    ['block.draft', { text: 'typed' }],
    ['block.draft', { text: 5 }],
  ]],
  'a block that can only be read': [{ ...BLOCK }, [['block.update', { code: 'a: 2', was: 'a: 1' }], ['block.draft', { text: 'x' }]]],
  'a block without the permission': [{ ...BLOCK, granted: [], ui: updates }, [['block.update', { code: 'a: 2', was: 'a: 1' }]]],
  'a panel': [{ slot: { type: 'panel', title: 'Translations' }, context: { note: { id: 'n', permission: 'owner', updated_at: 'now' } }, ui: { close: () => {} } }, [['host.hello'], ['ui.close'], ['bar.set', { title: 'x' }]]],
};
const tidy = (sent) => sent.map((m) => (m.result?.bye ? { ...m, result: { ...m.result, bye: 'a word' } } : m));

describe('the host of the preview says what the app says', () => {
  it.each(Object.keys(TALKS))('to %s', async (name) => {
    const [about, talk] = TALKS[name];
    const [mine, theirs] = [fake(ours, about), fake(real, about)];
    for (const [id, [method, params]] of talk.entries())
      for (const one of [mine, theirs]) {
        await one.say({ jsonrpc: '2.0', id, method, params });
        if (method === 'host.font') await vi.waitFor(() => expect(one.sent).toHaveLength(id + 1)); // (the app fetches that part first)
      }
    expect(mine.sent).toHaveLength(talk.length);
    for (const [i, [method]] of talk.entries()) expect([method, tidy([mine.sent[i]])]).toEqual([method, tidy([theirs.sent[i]])]);
    expect(mine.done).toEqual(theirs.done);
  });

  it('when something changes', async () => {
    const both = [fake(ours, { granted: ['events'] }), fake(real, { granted: ['events'] })];
    for (const { host } of both) {
      host.theme({ mode: 'dark' });
      host.context({ note: { id: 'n' } });
      host.changed([{ id: 'n', type: 'updated' }]);
      host.press(3, 'back');
      host.press(3, 'search', { text: 'x', n: 1 });
    }
    expect(both[0].sent).toHaveLength(5);
    expect(both[0].sent).toEqual(both[1].sent);
  });

  it('and knows the same methods', () => expect({ ...SERVER_METHODS }).toEqual({ ...REAL_METHODS }));
});

describe('the host of the preview', () => {
  it('hears nobody but its frame, and only what is well made', async () => {
    const t = fake(ours);
    await t.say({ jsonrpc: '2.0', id: 1, method: 'host.hello' }, {});
    await t.say({ id: 2, method: 'host.hello' });
    await t.say({ jsonrpc: '2.0', id: {}, method: 'host.hello' });
    await t.say({ maker: 'pong' });
    await t.say('hello');
    expect(t.sent).toEqual([]);
  });

  it('hears what a frame that is gone still has to keep, and nothing else', async () => {
    const t = fake(ours);
    await t.say({ jsonrpc: '2.0', id: 1, method: 'host.hello' });
    const { bye } = t.sent[0].result;
    const calls = [];
    const heard = fake((o) => ours({ ...o, onCall: ({ method }) => calls.push(method) }));
    heard.frame.contentWindow = null;
    await heard.say({ jsonrpc: '2.0', method: 'storage.set', params: { key: 'a', value: 1 } });
    await heard.say({ jsonrpc: '2.0', method: 'notes.list' });
    expect(calls).toEqual(['storage.set']);
    expect(bye).toMatch(/./);
    // (Firefox and WebKit don't say who sent it. Then it has to know the word.)
    const last = { jsonrpc: '2.0', method: 'storage.set', params: { key: 'a', value: 1 } };
    await heard.say({ ...last, bye: 'guessed' }, null);
    expect(calls).toHaveLength(1);
  });

  it('tells of each call, and of what it refused', async () => {
    const calls = [];
    const t = fake((o) => ours({ ...o, onCall: (call) => calls.push(call) }));
    await t.say({ jsonrpc: '2.0', id: 1, method: 'notes.list', params: { limit: 1 } });
    await t.say({ jsonrpc: '2.0', id: 2, method: 'notes.create', params: {} });
    expect(calls).toMatchObject([{ method: 'notes.list', params: { limit: 1 }, result: {} }, { method: 'notes.create', error: { data: { code: 'consent_needed', permission: 'notes.write' } } }]);
  });

  it.each([['packages.offer', 'packages'], ['gallery.share', 'gallery'], ['gallery.report', 'gallery']])('says that %s opens no window here', async (method, permission) => {
    const t = fake(ours, { granted: [permission] });
    await t.say({ jsonrpc: '2.0', id: 1, method, params: {} });
    expect(t.sent[0].error.data.code).toBe('not_here');
  });
});
