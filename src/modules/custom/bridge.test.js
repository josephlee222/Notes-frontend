import { describe, expect, it, vi } from 'vitest';
import { connectModule, isAbout, isWrite, makesNote, safeAppPath, SERVER_METHODS, wentInside } from './bridge';
import { itemToShare, pageContext } from './gallery';
import { fileName, isPackage, packageName, pictureType, sendInTurn } from './pictures';
import { codeRenderers, customNav, missingConsent, noteMenuItems } from './info';
import { permissionLong, permissionShort, slotText } from './words';

const signOut = vi.hoisted(() => ({}));
vi.mock('../../session', () => ({ onSignOut: (name, forget) => (signOut[name] = forget) }));
const fontCss = vi.hoisted(() => vi.fn());
vi.mock('../../fonts/load', () => ({ fontCss }));

function setup(over = {}) {
  const sent = [];
  const win = { postMessage: (msg, origin) => sent.push({ msg, origin }) };
  const frame = { contentWindow: win };
  let listener = null;
  const target = { addEventListener: (_, fn) => (listener = fn), removeEventListener: () => (listener = null) };
  const ui = { toast: vi.fn(), openNote: vi.fn(), navigate: vi.fn() };
  const call = vi.fn(async (method) => ({ result: { method } }));
  const onHello = vi.fn();
  const b = connectModule({ frame, module: { id: 'kanban', name: 'Kanban', version: '1.0.0' }, theme: { mode: 'light' }, granted: ['notes.read'], call, ui, onHello, target, acted: () => true, ...over });
  const send = async (data, source = win) => {
    listener({ source, data });
    await new Promise((r) => setTimeout(r, 0));
  };
  return { b, sent, send, ui, call, onHello, win, frame, get listener() { return listener; } };
}

const req = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });

describe('module bridge', () => {
  it('knows in Safari, too, that the focus went from the app’s own button into a module', () => {
    const body = {};
    const at = (activeElement, here = true) => wentInside({ body, hasFocus: () => here, activeElement });
    // Safari goes on naming the button; the others name the frame, or nothing yet. And without the focus the whole window lost it.
    expect([at({ tagName: 'BUTTON' }), at({ tagName: 'IFRAME' }), at(body), at(null), at({ tagName: 'BUTTON' }, false)]).toEqual([true, false, false, false, false]);
  });
  it('says hello with the host API, theme and permissions', async () => {
    const t = setup();
    await t.send(req(1, 'host.hello'));
    expect(t.onHello).toHaveBeenCalled();
    expect(t.sent[0].msg).toMatchObject({ jsonrpc: '2.0', id: 1, result: { hostApi: 2, theme: { mode: 'light' }, granted: ['notes.read'] } });
    expect(t.sent[0].origin).toBe('*');
  });

  it('hands over the files of the app’s font, when it has some', async () => {
    const t = setup();
    const ask = async (id, font) => {
      fontCss.mockImplementation(async () => font());
      await t.send(req(id, 'host.font'));
      await vi.waitFor(() => expect(t.sent.at(-1).msg.id).toBe(id));
      return t.sent.at(-1).msg;
    };
    expect(await ask(1, () => '')).toMatchObject({ result: { css: '' } });
    expect(fontCss).toHaveBeenLastCalledWith(undefined);
    t.b.theme({ mode: 'light', fontId: 'inter' });
    expect(await ask(2, () => '@font-face{}')).toMatchObject({ result: { css: '@font-face{}' } });
    expect(fontCss).toHaveBeenLastCalledWith('inter');
    // (Offline, and it was never here.)
    expect((await ask(3, () => Promise.reject(new Error('no font')))).error).toBeTruthy();
  });

  it('ignores messages from anything but its frame, and malformed ones', async () => {
    const t = setup();
    await t.send(req(1, 'host.hello'), {});
    await t.send({ id: 2, method: 'host.hello' });
    await t.send(req({}, 'host.hello'));
    await t.send('hello');
    expect(t.sent).toEqual([]);
  });

  it('forwards granted server methods and refuses others', async () => {
    const t = setup();
    await t.send(req(1, 'notes.list', { limit: 5 }));
    expect(t.call).toHaveBeenCalledWith('notes.list', { limit: 5 });
    expect(t.sent[0].msg.result).toEqual({ method: 'notes.list' });
    await t.send(req(2, 'notes.create', { title: 'x' }));
    expect(t.call).toHaveBeenCalledTimes(1);
    expect(t.sent[1].msg.error.data).toMatchObject({ code: 'consent_needed', permission: 'notes.write' });
    t.b.granted(['notes.read', 'notes.write']);
    await t.send(req(3, 'notes.create', { title: 'x' }));
    expect(t.call).toHaveBeenCalledTimes(2);
    await t.send(req(4, 'files.delete'));
    expect(t.sent.at(-1).msg.error.code).toBe(-32601);
  });

  it('tells about note changes only with the events permission', async () => {
    const t = setup();
    const changes = [{ id: 'a', type: 'updated', updated_at: '2026-12-26T00:00:00Z' }];
    t.b.changed(changes);
    expect(t.sent).toEqual([]);
    t.b.granted(['events']);
    t.b.changed(changes);
    expect(t.sent.at(-1).msg).toEqual({ jsonrpc: '2.0', method: 'notes.changed', params: { changes } });
  });

  it('knows which calls change notes', () => {
    expect(Object.keys(SERVER_METHODS).filter(isWrite)).toEqual(['notes.create', 'notes.update', 'notes.updateMany', 'labels.rename']);
  });

  it('puts webhooks and other sites in words', () => {
    expect(permissionLong('webhooks:note:hooks.example.com:8443')).toMatch(/^Send your notes .* to hooks\.example\.com:8443 /);
    expect(permissionLong('webhooks:ids:hooks.example.com')).toMatch(/Note content isn't sent$/);
    expect(permissionShort('webhooks:other')).toBe('webhooks:other');
    expect(permissionShort('storage')).toBe('Store data');
    expect(permissionShort('network:api.example.com:8443')).toBe('Connect to api.example.com:8443');
    expect(permissionLong('network:api.example.com')).toMatch(/^Exchange data with api\.example\.com, /);
  });

  it('passes on the server error code', async () => {
    const err = Object.assign(new Error('The note changed since you read it'), { status: 409, code: 'conflict', data: { error: 'x', code: 'conflict', note: { id: 'n' } } });
    const t = setup({ call: vi.fn(async () => Promise.reject(err)) });
    await t.send(req(1, 'notes.list'));
    expect(t.sent[0].msg.error).toMatchObject({ code: -32000, message: 'The note changed since you read it', data: { code: 'conflict', note: { id: 'n' } } });
  });

  it('ui calls are checked', async () => {
    const t = setup();
    await t.send(req(1, 'ui.toast', { message: '  Saved ' }));
    expect(t.ui.toast).toHaveBeenCalledWith('Saved');
    await t.send(req(2, 'ui.openNote', { id: 'abc-1' }));
    expect(t.ui.openNote).toHaveBeenCalledWith('abc-1');
    await t.send(req(3, 'ui.navigate', { to: '//evil.example' }));
    await t.send(req(4, 'ui.navigate', { to: 'javascript:alert(1)' }));
    expect(t.ui.navigate).not.toHaveBeenCalled();
    expect(t.sent.filter((s) => s.msg.error)).toHaveLength(2);
    await t.send(req(5, 'ui.navigate', { to: '/settings?page=features' }));
    expect(t.ui.navigate).toHaveBeenCalledWith('/settings?page=features');
  });

  it('scrolls a part of the page into view, when that is one and the person just did something', async () => {
    const reveal = vi.fn();
    let acted = true;
    const t = setup({ ui: { toast: vi.fn(), reveal }, acted: () => acted });
    await t.send(req(1, 'ui.reveal', { top: 10.5, bottom: 80 }));
    expect(reveal).toHaveBeenCalledWith(10.5, 80);
    for (const params of [undefined, {}, { top: 5 }, { top: 9, bottom: 1 }, { top: '1', bottom: 2 }, { top: 0, bottom: Infinity }, { top: 0, bottom: 1e6 }]) await t.send(req(2, 'ui.reveal', params));
    expect(reveal).toHaveBeenCalledTimes(1);
    expect(t.sent.filter((s) => s.msg.error)).toHaveLength(7);
    // (Not for long: someone who scrolls on after a press isn't held back.)
    acted = false;
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1100);
    await t.send(req(5, 'ui.reveal', { top: 0, bottom: 1 }));
    expect([reveal.mock.calls.length, t.sent.at(-1).msg.error.data.code]).toEqual([1, 'no_click']);
    vi.restoreAllMocks();
    const other = setup({ ui: { toast: vi.fn(), reveal }, acted: () => acted });
    await other.send(req(3, 'ui.reveal', { top: 0, bottom: 1 }));
    expect(other.sent[0].msg.error.data).toEqual({ code: 'no_click' });
    await setup().send(req(4, 'ui.reveal', { top: 0, bottom: 1 })); // (a page scrolls itself)
  });

  it('takes people elsewhere only right after they did something, also when it takes an answer first', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    let acted = false;
    const t = setup({ acted: () => acted });
    const go = async () => {
      const n = t.ui.openNote.mock.calls.length + t.ui.navigate.mock.calls.length;
      await t.send(req(1, 'ui.openNote', { id: 'a' }));
      await t.send(req(2, 'ui.navigate', { to: '/settings' }));
      return t.ui.openNote.mock.calls.length + t.ui.navigate.mock.calls.length - n;
    };
    await t.send(req(0, 'host.hello'));
    expect(await go()).toBe(0);
    expect(t.sent.at(-1).msg.error).toMatchObject({ code: -32000, data: { code: 'no_click' } });
    acted = true;
    await t.send(req(3, 'notes.list')); // a click that asks the server something
    acted = false;
    vi.advanceTimersByTime(18_000); // a slow answer
    expect(await go()).toBe(2);
    vi.advanceTimersByTime(2500);
    expect(await go()).toBe(0);
    vi.useRealTimers();
  });

  it('a click elsewhere in the app counts for a page, but in a note it has to be in the module', async () => {
    const slot = (type) => ({ slot: { type }, acted: undefined });
    vi.stubGlobal('navigator', { userActivation: { isActive: false } });
    vi.stubGlobal('document', { activeElement: null });
    const opens = async (t) => (await t.send(req(1, 'ui.openNote', { id: 'a' })), t.ui.openNote.mock.calls.length > 0);
    expect(await opens(setup(slot('page')))).toBe(false);
    expect(await opens(setup(slot('note_action')))).toBe(true); // was just picked in the menu
    navigator.userActivation.isActive = true;
    expect(await opens(setup(slot('page')))).toBe(true);
    expect(await opens(setup({ acted: undefined }))).toBe(true); // no slot is a page
    for (const type of ['codeblock', 'panel']) {
      const t = setup(slot(type));
      expect(await opens(t)).toBe(false);
      document.activeElement = t.frame;
      expect(await opens(t)).toBe(true);
    }
    vi.unstubAllGlobals();
  });

  it('opens the address that makes a note only with the permission to write', async () => {
    const t = setup();
    await t.send(req(1, 'ui.navigate', { to: '/new?type=checklist' }));
    expect(t.sent[0].msg.error.data).toMatchObject({ code: 'consent_needed', permission: 'notes.write' });
    expect(t.ui.navigate).not.toHaveBeenCalled();
    t.b.granted(['notes.write']);
    await t.send(req(2, 'ui.navigate', { to: '/new?type=checklist' }));
    expect(t.ui.navigate).toHaveBeenCalled();
    expect(['/new', '/new/', '/NEW#x', '/%6eew', '/a/../new', '/./new?x=1', '/new\\'].map(makesNote)).toEqual(Array(7).fill(true));
    expect(['/', '/news', '/note/new', '/settings?to=/new', '/%zz', '/a%2f..%2fnew'].map(makesNote)).toEqual(Array(6).fill(false));
  });

  it('hears what a page keeps as its frame is taken away, and nothing else', async () => {
    const t = setup({ granted: ['notes.read', 'notes.write', 'storage'] });
    await t.send(req(1, 'host.hello'));
    const { bye } = t.sent[0].msg.result;
    expect(bye.length).toBeGreaterThan(20);
    t.frame.contentWindow = null;
    t.b.dispose();
    const last = (n, more, source) => t.send({ ...req(n, 'storage.set', { key: 'a', value: n }), ...more }, source);
    await last(2, {}, t.win); // Chrome still says who it is from
    await last(3, { bye }, null); // Firefox and Safari don't
    expect(t.call.mock.calls.map(([, p]) => p.value)).toEqual([2, 3]);
    await last(4, {}, null);
    await last(5, { bye: 'no' }, null);
    await last(6, { bye }, {}); // another frame
    await t.send({ ...req(7, 'notes.update', { id: 'x' }), bye }, null);
    await t.send({ ...req(8, 'ui.navigate', { to: '/settings' }), bye }, null);
    expect(t.call).toHaveBeenCalledTimes(2);
    expect(t.ui.navigate).not.toHaveBeenCalled();
  });

  it('sends theme changes and stops listening when disposed', async () => {
    const t = setup();
    t.b.theme({ mode: 'dark' });
    expect(t.sent[0].msg).toEqual({ jsonrpc: '2.0', method: 'host.theme', params: { mode: 'dark' } });
    vi.useFakeTimers();
    t.b.dispose();
    t.listener({ source: t.win, data: req(1, 'host.hello') });
    expect(t.onHello).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    vi.useRealTimers();
    expect(t.listener).toBe(null);
  });

  it('notifications get no answer', async () => {
    const t = setup();
    await t.send({ jsonrpc: '2.0', method: 'ui.toast', params: { message: 'hi' } });
    expect(t.ui.toast).toHaveBeenCalled();
    expect(t.sent).toEqual([]);
  });
});

describe('custom module info', () => {
  const info = { name: 'Kanban', base: 'https://ext/kanban/1.0.0/', icon: 'icon.svg', permissions: ['notes.read', 'notes.write'], granted: ['notes.read'], slots: [{ type: 'page', title: 'Board', entry: 'index.html' }] };
  it('lists what still needs consent', () => {
    expect(missingConsent(info)).toEqual(['notes.write']);
    expect(missingConsent({ ...info, granted: info.permissions })).toEqual([]);
  });
  it('adds rail items for modules that are on and have a page', () => {
    const user = { modules: [{ id: 'kanban', enabled: true, custom: info }, { id: 'off', enabled: false, custom: info }, { id: 'tasks', enabled: true }] };
    const items = customNav(user, null);
    expect(items.map((i) => [i.id, i.to, i.label])).toEqual([['m:kanban', '/m/kanban', 'Board']]);
    expect(customNav(user, null)[0].Icon).toBe(items[0].Icon); // same component every time
  });
  it('knows its server methods', () => {
    expect(Object.keys(SERVER_METHODS)).toContain('notes.update');
    expect(safeAppPath('/note/1')).toBe(true);
    expect(safeAppPath('/\\evil')).toBe(false);
  });
});

describe('module slots inside notes', () => {
  const slot = { type: 'codeblock', language: 'kanban', title: 'Kanban board', entry: 'block.html', template: 'To do' };

  it('tells the module where it shows and what, and when that changes', async () => {
    const t = setup({ slot, context: { code: 'To do', language: 'kanban' } });
    await t.send(req(1, 'host.hello'));
    expect(t.sent[0].msg.result).toMatchObject({ slot: { type: 'codeblock', title: 'Kanban board', language: 'kanban' }, context: { code: 'To do' } });
    t.b.context({ code: 'Doing', language: 'kanban' });
    expect(t.sent[1].msg).toEqual({ jsonrpc: '2.0', method: 'host.context', params: { code: 'Doing', language: 'kanban' } });
    await t.send(req(2, 'host.hello'));
    expect(t.sent[2].msg.result.context.code).toBe('Doing');
  });

  it('is a page without a slot', async () => {
    const t = setup();
    await t.send(req(1, 'host.hello'));
    expect(t.sent[0].msg.result).toMatchObject({ slot: { type: 'page' }, context: {} });
  });

  it('takes the height a module asks for, within reason, where the slot has one to give', async () => {
    const resize = vi.fn((h) => Math.min(h, 500));
    const t = setup({ ui: { toast: vi.fn(), resize } });
    await t.send(req(1, 'ui.resize', { height: 120.2 }));
    expect(resize).toHaveBeenLastCalledWith(121);
    expect(t.sent[0].msg.result).toEqual({ height: 121 });
    await t.send(req(2, 'ui.resize', { height: 1e9 }));
    expect(t.sent[1].msg.result).toEqual({ height: 500 });
    for (const [i, height] of [[3, -1], [4, 'tall'], [5, NaN]]) await t.send(req(i, 'ui.resize', { height }));
    expect(t.sent.slice(2).map((m) => m.msg.error.code)).toEqual([-32600, -32600, -32600]);
    const page = setup();
    await page.send(req(1, 'ui.resize', { height: 100 }));
    expect(page.sent[0].msg.result).toEqual({ height: null });
  });

  it('lets a code block change its own text, with permission and where the note can be edited', async () => {
    const update = vi.fn((_code, was) => {
      if (was !== 'To do') throw Object.assign(new Error('changed'), { code: 'conflict' });
    });
    const ui = { toast: vi.fn(), update };
    const t = setup({ slot, ui, granted: ['notes.write'] });
    await t.send(req(1, 'block.update', { code: 'To do\r\n- a', was: 'To do' }));
    expect(update).toHaveBeenCalledWith('To do\n- a', 'To do');
    expect(t.sent[0].msg).toEqual({ jsonrpc: '2.0', id: 1, result: null });
    await t.send(req(2, 'block.update', { code: 'x', was: 'Old' }));
    expect(t.sent[1].msg.error.data).toEqual({ code: 'conflict' });
    for (const [i, params] of [[3, { code: 5, was: '' }], [4, { code: 'x' }], [5, { code: 'x'.repeat(100_001), was: '' }]]) await t.send(req(i, 'block.update', params));
    expect(t.sent.slice(2).map((m) => m.msg.error.code)).toEqual([-32600, -32600, -32600]);
    delete ui.update; // the note is only shown now
    await t.send(req(6, 'block.update', { code: 'x', was: 'To do' }));
    expect(t.sent[5].msg.error.data).toEqual({ code: 'read_only' });
    ui.update = update;
    t.b.granted(['notes.read']);
    await t.send(req(7, 'block.update', { code: 'x', was: 'To do' }));
    expect(t.sent.at(-1).msg.error.data).toEqual({ code: 'consent_needed', permission: 'notes.write' });
    expect(update).toHaveBeenCalledTimes(2);
  });

  it('hears what is typed in a code block and not in its text yet', async () => {
    const draft = vi.fn();
    const t = setup({ ui: { draft } });
    await t.send(req(1, 'block.draft', { text: 'Buy milk' }));
    await t.send(req(2, 'block.draft', { text: '' }));
    await t.send(req(3, 'block.draft', {}));
    // With what the block's text would be, so the app can put it in when the page goes.
    await t.send(req(4, 'block.draft', { text: 'Buy milk', code: 'To do\r\n- Buy milk', was: 'To do' }));
    await t.send(req(5, 'block.draft', { text: 'Buy milk', code: 'To do\n- Buy milk' }));
    expect(draft.mock.calls).toEqual([['Buy milk', null], ['', null], ['Buy milk', { code: 'To do\n- Buy milk', was: 'To do' }], ['Buy milk', null]]);
    expect(t.sent.map((m) => m.msg.error?.code)).toEqual([undefined, undefined, -32600, undefined, undefined]);
  });

  it('says which features of the app are on', async () => {
    const t = setup({ features: ['reminders'] });
    await t.send(req(1, 'host.hello'));
    expect(t.sent[0].msg.result.features).toEqual(['reminders']);
  });

  it('speaks the language it is told to', async () => {
    const t = setup({ speaks: () => 'ja' });
    await t.send(req(1, 'host.hello'));
    expect(t.sent[0].msg.result.language).toBe('ja');
  });

  it('closes slots that can close', async () => {
    const close = vi.fn();
    const t = setup({ ui: { toast: vi.fn(), close } });
    await t.send(req(1, 'ui.close'));
    expect(close).toHaveBeenCalledTimes(1);
    const page = setup();
    await page.send(req(1, 'ui.close'));
    expect(page.sent[0].msg.result).toBe(null);
  });

  const user = (...mods) => ({ modules: mods.map(([id, slots, over]) => ({ id, enabled: true, custom: { name: id, version: '1.0.0', base: `https://ext/${id}/`, entry: 'index.html', permissions: [], slots }, ...over })) });
  const panel = { type: 'panel', title: 'Board', entry: 'panel.html' };
  const action = { type: 'note_action', title: 'Add to board', entry: 'action.html' };

  it('finds who draws a language: modules that are on, the first by order', () => {
    const u = user(['a', [slot]], ['b', [slot, { ...slot, language: 'lanes' }]], ['c', [{ ...slot, language: 'off' }], { enabled: false }]);
    const got = codeRenderers(u);
    expect(Object.fromEntries(Object.entries(got).map(([l, r]) => [l, r.id]))).toEqual({ kanban: 'a', lanes: 'b' });
    expect(codeRenderers(null)).toBe(codeRenderers({ modules: [] }));
  });

  // Words every plain object answers to: a code block with one as its language took the whole app down.
  const BUILT_IN = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf'];
  it('nobody draws a language named after something objects have, unless a module does', () => {
    for (const got of [codeRenderers(null), codeRenderers(user(['a', [slot]]))]) for (const w of BUILT_IN) expect(got[w]).toBe(undefined);
    const got = codeRenderers(user(['a', BUILT_IN.map((language) => ({ ...slot, language }))]));
    expect(BUILT_IN.map((w) => got[w].id)).toEqual(BUILT_IN.map(() => 'a'));
  });

  it('such a word is no method, permission or slot either', async () => {
    const t = setup();
    for (const [i, w] of BUILT_IN.entries()) await t.send(req(i, w));
    expect(t.sent.map((m) => m.msg.error?.code)).toEqual(BUILT_IN.map(() => -32601));
    expect(t.call).not.toHaveBeenCalled();
    for (const w of BUILT_IN) {
      expect(isWrite(w)).toBe(false);
      expect([permissionShort(w), permissionLong(w), slotText({ type: w })]).toEqual([w, w, w]);
    }
  });

  it('the word for a block is told, but not one that the module maker made up', () => {
    const says = (language) => slotText({ type: 'codeblock', language });
    expect(['kanban', 'my-modules', 'my-module-5r0k', 'my-module-5r0k-a1b2'].map(says)).toEqual(['Code block: kanban', 'Code block: my-modules', 'Note block', 'Note block']);
  });

  it('lists panels and actions for the note menu, naming the module when titles clash', () => {
    const items = noteMenuItems(user(['a', [slot, panel, action]], ['b', [panel]], ['c', [action], { enabled: false }]));
    expect(items.map((i) => [i.type, i.label])).toEqual([['panel', 'Board (a)'], ['note_action', 'Add to board'], ['panel', 'Board (b)']]);
    expect(new Set(items.map((i) => i.key)).size).toBe(3);
    expect(noteMenuItems(null)).toEqual([]);
  });
});

describe('the app bar', () => {
  const what = { rev: 3, title: 'Board', actions: [{ id: 'a', icon: 'M1 1h2z', label: 'A' }] };
  it('is there for a page, which then hears so', async () => {
    const t = setup();
    await t.send(req(1, 'host.hello'));
    await t.send(req(2, 'bar.set', what));
    expect(t.sent[0].msg.result.bar).toBe(undefined);
    expect(t.sent[1].msg.error.data.code).toBe('no_bar');

    const bar = vi.fn();
    const p = setup({ ui: { bar, barSearch: vi.fn() } });
    await p.send(req(1, 'host.hello'));
    await p.send(req(2, 'bar.set', what));
    expect(p.sent[0].msg.result.bar).toBe(true);
    expect(bar).toHaveBeenCalledWith(expect.objectContaining({ rev: 3, title: 'Board', depth: 0 }));
  });
  it('shows nothing that is wrong, and says why', async () => {
    const bar = vi.fn();
    const t = setup({ ui: { bar } });
    await t.send(req(1, 'bar.set', { ...what, title: 5 }));
    expect(bar).not.toHaveBeenCalled();
    expect(t.sent[0].msg.error).toMatchObject({ code: -32600, message: expect.stringMatching(/title/) });
  });
  it('tells the module what was pressed or typed', () => {
    const t = setup();
    t.b.press(3, 'action/a');
    t.b.press(3, 'search', { text: '', n: 2 });
    expect(t.sent.map((m) => m.msg)).toEqual([
      { jsonrpc: '2.0', method: 'host.bar', params: { rev: 3, id: 'action/a' } },
      { jsonrpc: '2.0', method: 'host.bar', params: { rev: 3, id: 'search', value: { text: '', n: 2 } } },
    ]);
  });
});

describe('what a module can do without', () => {
  it('is asked for in the app’s window, all that is missing at once, and then it may use it', async () => {
    let answer;
    const ask = vi.fn(() => new Promise((done) => (answer = done)));
    const t = setup({ ui: { ask }, optional: ['notes.write', 'labels.read'] });
    await t.send(req(1, 'host.hello'));
    expect(t.sent[0].msg.result).toMatchObject({ granted: ['notes.read'], optional: ['notes.write', 'labels.read'] });
    await t.send(req(2, 'labels.list'));
    expect([t.sent[1].msg.error.data, t.call.mock.calls.length]).toEqual([{ code: 'consent_needed', permission: 'labels.read' }, 0]);

    await t.send(req(3, 'permissions.ask', { names: ['notes.read', 'labels.read', 'notes.write', 'labels.read'] }));
    expect(ask.mock.calls).toEqual([[['labels.read', 'notes.write']]]);
    await t.send(req(4, 'permissions.ask', { names: ['labels.read'] }));
    expect(t.sent[2].msg.error.data.code).toBe('busy');
    t.b.granted(['notes.read', 'notes.write', 'labels.read']);
    answer(true);
    await vi.waitFor(() => expect(t.sent).toHaveLength(5));
    expect(t.sent.slice(3).map((m) => m.msg)).toEqual([
      { jsonrpc: '2.0', method: 'host.granted', params: { granted: ['notes.read', 'notes.write', 'labels.read'] } },
      { jsonrpc: '2.0', id: 3, result: { granted: true } },
    ]);
    await t.send(req(5, 'labels.list'));
    expect(t.call).toHaveBeenCalledTimes(1);
  });
  it('is only asked for after a click, and only what module.json lists', async () => {
    let acted = false;
    const ask = vi.fn(async () => false);
    const t = setup({ ui: { ask }, optional: ['labels.read'], acted: () => acted });
    const said = async (names) => (await t.send(req(1, 'permissions.ask', { names })), t.sent.at(-1).msg);
    expect((await said(['labels.read'])).error.data.code).toBe('no_click');
    acted = true;
    expect((await said(['labels.read', 'storage'])).error.data).toEqual({ code: 'not_declared', permission: 'storage' });
    expect((await said(['notes.read'])).result).toEqual({ granted: true }); // (has it)
    for (const wrong of [undefined, [], 'labels.read', [1]]) expect((await said(wrong)).error.code).toBe(-32600);
    expect(ask).not.toHaveBeenCalled();
    expect((await said(['labels.read'])).result).toEqual({ granted: false });
  });
  it('is not asked for until they give in: after a no they have to press something else', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      let active = true; // whether the browser counts a press; the one on "Not now" too
      let answer = false;
      const ui = { ask: vi.fn(async () => answer), share: vi.fn(async () => null), openNote: vi.fn(), bar: vi.fn() };
      // As in a menu action: what opened it counts for as long as it runs, but not again.
      const t = setup({ ui, granted: ['gallery'], optional: ['labels.read'], acted: (again) => active || !again });
      const code = async (after = 0, method = 'permissions.ask', params = { names: ['labels.read'] }) => {
        vi.advanceTimersByTime(after);
        await t.send(req(1, method, params));
        return t.sent.at(-1).msg.error?.data.code || 'ok';
      };
      const share = (after) => code(after, 'gallery.share', { kind: 'deck', title: 'Words', content: 1 });
      expect([await code(), await code(), await share(900)]).toEqual(['ok', 'no_click', 'no_click']);
      expect(await code(0, 'ui.openNote', { id: 'a' })).toBe('ok'); // (it goes on without)
      // They may have pressed the same button once more. After the second no that has to be certain.
      expect([await code(200), await code(1100), await share(3800)]).toEqual(['ok', 'no_click', 'no_click']);
      active = false;
      expect(await code(200)).toBe('no_click');
      active = true;
      expect([await share(), await code()]).toEqual(['ok', 'no_click']);
      // A button of the app bar was pressed: that is another press, however soon it came.
      t.b.press(1, 'ask');
      answer = true;
      expect([await code(), await share()]).toEqual(['ok', 'ok']);
      expect([ui.ask.mock.calls.length, ui.share.mock.calls.length]).toEqual([3, 2]);
    } finally {
      vi.useRealTimers();
    }
  });
  it('can’t be asked for where there is no window for it', async () => {
    const t = setup({ optional: ['labels.read'] });
    await t.send(req(1, 'host.hello'));
    expect(t.sent[0].msg.result).not.toHaveProperty('optional');
    await t.send(req(2, 'permissions.ask', { names: ['labels.read'] }));
    expect(t.sent[1].msg.error.data.code).toBe('not_declared');
  });
  it('is said again only when it changed', () => {
    const t = setup();
    t.b.granted(['notes.read']);
    expect(t.sent).toEqual([]);
    t.b.granted([]);
    expect(t.sent.map((m) => m.msg.params)).toEqual([{ granted: [] }]);
  });
});

it('knows which of a module’s calls are about the open note', () => {
  expect(isAbout('a', 'notes.update', { id: 'a' })).toBe(true);
  expect(isAbout('a', 'notes.update', { id: 'b' })).toBe(false);
  expect(isAbout('a', 'notes.updateMany', { ids: ['b', 'a'] })).toBe(true);
  expect(isAbout('a', 'notes.updateMany', { ids: ['b'] })).toBe(false);
  expect(isAbout('a', 'labels.rename', { from: 'x', to: 'y' })).toBe(true);
  expect(isAbout('a', 'notes.create', { title: 'x' })).toBe(false);
});

describe('pictures', () => {
  const PNG = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0])], { type: 'text/html' });
  const page = new Blob(['<script>alert(1)</script>'], { type: 'image/png' });

  it('knows a picture by its first bytes, whatever the module says it is', async () => {
    expect(await pictureType(PNG)).toBe('image/png');
    expect(await pictureType(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])]))).toBe('image/jpeg');
    expect(await pictureType(new Blob(['RIFF1234WEBPVP8 ']))).toBe('image/webp');
    expect(await pictureType(new Blob(['GIF89a']))).toBe('image/gif');
    for (const not of [page, new Blob([]), new Blob(['RIFF1234WAVE']), 'x', null, undefined, { size: 3 }]) expect(await pictureType(not)).toBe(null);
  });

  it('gives it a plain name with the right ending', () => {
    expect(fileName('My board', 'image/png')).toBe('My board.png');
    expect(fileName('../../etc/pass\u0000wd.html', 'image/png')).toBe('etc pass wd.html.png');
    expect(fileName('holiday.JPG', 'image/webp')).toBe('holiday.webp');
    for (const none of ['', '...', undefined, 7, '/']) expect(fileName(none, 'image/jpeg')).toBe('picture.jpg');
    expect(fileName('板'.repeat(200), 'image/png')).toBe(`${'板'.repeat(80)}.png`);
    expect(fileName('👨‍👩‍👧 می‌خواهم', 'image/png')).toBe('👨‍👩‍👧 می‌خواهم.png'); // (joined with letters that can't be seen)
    const flag = String.fromCodePoint(0x1f3f4, 0xe0067, 0xe0062, 0xe0077, 0xe006c, 0xe0073, 0xe007f); // Wales: letters that can't be seen, too
    expect(fileName(`${flag} trip`, 'image/png')).toBe(`${flag} trip.png`);
    expect(fileName('a\u202egnp.exe', 'image/png')).toBe('a gnp.exe.png');
  });
  it('are sent two at a time, and the app asks before it is closed meanwhile', async () => {
    const asks = new Set();
    vi.stubGlobal('window', { addEventListener: (type) => asks.add(type), removeEventListener: (type) => asks.delete(type) });
    const ends = [];
    const sent = Array.from({ length: 4 }, (_, i) => sendInTurn(() => new Promise((resolve, reject) => (ends[i] = i === 1 ? reject : resolve))).catch(() => 'failed'));
    await vi.waitFor(() => expect([ends.length, asks.size]).toEqual([2, 1]));
    ends[1](new Error('no'));
    await vi.waitFor(() => expect(ends.length).toBe(3));
    ends[0]('a');
    await vi.waitFor(() => expect(ends.length).toBe(4));
    expect(asks.size).toBe(1);
    ends[2]('c');
    ends[3]('d');
    expect(await Promise.all(sent)).toEqual(['a', 'failed', 'c', 'd']);
    expect(asks.size).toBe(0);
    vi.unstubAllGlobals();
  });
  it('don’t keep the others waiting when the connection has gone quiet', async () => {
    const asks = new Set();
    vi.stubGlobal('window', { addEventListener: (type) => asks.add(type), removeEventListener: (type) => asks.delete(type) });
    vi.useFakeTimers();
    const ends = [];
    const sent = Array.from({ length: 4 }, (_, i) => sendInTurn(() => new Promise((resolve) => (ends[i] = resolve))));
    await vi.advanceTimersByTimeAsync(80_000);
    expect(ends.length).toBe(2);
    await vi.advanceTimersByTimeAsync(11_000);
    expect(ends.length).toBe(4);
    ends[2]();
    ends[3]();
    await vi.advanceTimersByTimeAsync(1);
    expect(asks.size).toBe(1); // (two of them still have no answer)
    ends[0]();
    ends[1]();
    await Promise.all(sent);
    expect(asks.size).toBe(0);
    // Two at once, as before.
    const more = Array.from({ length: 3 }, (_, i) => sendInTurn(() => new Promise((resolve) => (ends[4 + i] = resolve))));
    await vi.advanceTimersByTimeAsync(1);
    expect(ends.length).toBe(6);
    ends[4]();
    ends[5]();
    await vi.advanceTimersByTimeAsync(1);
    ends[6]();
    await Promise.all(more);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('are saved for the person, right after they pressed something', async () => {
    let acted = false;
    const saveFile = vi.fn(async () => 'saved');
    const t = setup({ ui: { toast: vi.fn(), saveFile }, acted: () => acted });
    const ask = async (id, params) => (await t.send(req(id, 'ui.saveFile', params)), vi.waitFor(() => t.sent.find((s) => s.msg.id === id).msg));
    expect((await ask(1, { file: PNG, name: 'Board' })).error.data.code).toBe('no_click');
    acted = true;
    expect((await ask(2, { file: PNG, name: 'Board' })).result).toEqual({ saved: true, shared: false });
    expect(saveFile.mock.calls[0][0].type).toBe('image/png');
    expect(saveFile.mock.calls[0][1]).toBe('Board.png');
    expect((await ask(3, { file: page, name: 'a.png' })).error.code).toBe(-32600);
    expect((await ask(4, undefined)).error.code).toBe(-32600);
    expect(saveFile).toHaveBeenCalledTimes(1);
  });

  it('are saved once for a press, however often the module asks', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      let acted = true;
      const saveFile = vi.fn(async () => 'saved');
      const t = setup({ ui: { toast: vi.fn(), saveFile, bar: vi.fn() }, acted: () => acted });
      let n = 0;
      const ask = async () => (await t.send(req(++n, 'ui.saveFile', { file: PNG })), vi.waitFor(() => t.sent.find((s) => s.msg.id === n).msg));
      const code = async () => (await ask()).error?.data.code || 'ok';
      expect([await code(), await code(), await code()]).toEqual(['ok', 'no_click', 'no_click']);
      vi.advanceTimersByTime(4000); // (a browser may still count the same press)
      expect(await code()).toBe('no_click');
      acted = false;
      vi.advanceTimersByTime(1500);
      expect(await code()).toBe('no_click');
      acted = true;
      saveFile.mockResolvedValueOnce('shared');
      expect((await ask()).result).toEqual({ saved: true, shared: true });
      // A button of the app bar was pressed: that is another press, however soon it came.
      t.b.press(1, 'save');
      saveFile.mockResolvedValueOnce(null);
      expect((await ask()).result).toEqual({ saved: false, shared: false });
      expect(saveFile).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('that were on their way when the page was left are there for the next one', async () => {
    let arrive;
    const upload = vi.fn(() => new Promise((resolve) => (arrive = () => resolve({ result: { url: '/uploads/a.png' } }))));
    const one = setup({ upload, granted: ['uploads'] });
    await one.send(req(1, 'uploads.add', { file: PNG, id: 'p1' }));
    await vi.waitFor(() => expect(upload).toHaveBeenCalled());
    one.b.dispose();
    const two = setup({ upload, granted: ['uploads'] });
    await two.send(req(1, 'uploads.again', { id: 'p1' }));
    expect(two.sent).toEqual([]); // (still on its way)
    arrive();
    await vi.waitFor(() => expect(two.sent[0].msg.result).toEqual({ url: '/uploads/a.png' }));
    await two.send(req(2, 'uploads.again', { id: 'p2' }));
    expect(two.sent[1].msg.error.data.code).toBe('gone');
    // Another module has no part in it, nor one that may not add pictures.
    const other = setup({ upload, granted: ['uploads'], module: { id: 'other', name: 'Other', version: '1.0.0' } });
    await other.send(req(1, 'uploads.again', { id: 'p1' }));
    expect(other.sent[0].msg.error.data.code).toBe('gone');
    other.b.granted([]);
    await other.send(req(2, 'uploads.again', { id: 'p1' }));
    expect(other.sent.at(-1).msg.error.data.code).toBe('consent_needed');
    // Nor has whoever signs in on this device next.
    signOut.moduleUploads();
    await two.send(req(3, 'uploads.again', { id: 'p1' }));
    expect(two.sent[2].msg.error.data.code).toBe('gone');
  });

  it('are added to the person’s files only with the permission', async () => {
    const upload = vi.fn(async (file) => ({ result: { url: `/uploads/${file.name}` } }));
    const t = setup({ upload });
    const ask = async (id, params) => (await t.send(req(id, 'uploads.add', params)), vi.waitFor(() => t.sent.find((s) => s.msg.id === id).msg));
    expect((await ask(1, { file: PNG })).error.data).toEqual({ code: 'consent_needed', permission: 'uploads' });
    t.b.granted(['uploads']);
    expect((await ask(2, { file: PNG, name: 'cat.png' })).result).toEqual({ url: '/uploads/cat.png' });
    expect(upload.mock.calls[0][0].type).toBe('image/png');
    expect((await ask(3, { file: page })).error.data.code).toBe('not_a_picture');
    upload.mockRejectedValueOnce(Object.assign(new Error('Storage quota exceeded'), { status: 413, data: { error: 'x', code: 'quota_full' }, code: 'quota_full' }));
    expect((await ask(4, { file: PNG })).error).toMatchObject({ message: 'Storage quota exceeded', data: { code: 'quota_full' } });
    expect(upload).toHaveBeenCalledTimes(2);
  });
});

describe('a package that a module offers', () => {
  const zip = new Blob(['PK\x03\x04 and the rest']);
  const page = (over = {}) => {
    const closes = [];
    const offer = vi.fn(() => new Promise((resolve) => closes.push(resolve)));
    const t = setup({ granted: ['packages'], ui: { toast: vi.fn(), offer }, ...over });
    return { ...t, offer, close: async (answer) => (closes.shift()(answer), await new Promise((r) => setTimeout(r, 0))) };
  };
  const ask = (t, id = 1, params = { file: zip, name: 'water-1.3.0.zip' }) => t.send(req(id, 'packages.offer', params)).then(() => vi.waitFor(() => expect(t.offer.mock.calls.length + t.sent.length).toBeGreaterThan(0)));
  const code = (t) => t.sent.at(-1).msg.error?.data?.code;

  it('is shown, and the module hears how that ended', async () => {
    const t = page();
    await ask(t);
    const [blob, name] = t.offer.mock.calls[0];
    expect([blob.type, blob.size, name]).toEqual(['application/zip', zip.size, 'water-1.3.0.zip']);
    expect(t.sent).toEqual([]);
    await t.close({ saved: true, installed: '1.3.0', more: 'not for the module' });
    expect(t.sent[0].msg.result).toEqual({ saved: true, installed: '1.3.0', asked: null });
    await ask(t, 2);
    await vi.waitFor(() => expect(t.offer).toHaveBeenCalledTimes(2));
    await t.close(undefined); // (the window couldn't be fetched)
    expect(t.sent[1].msg).toMatchObject({ id: 2, result: { saved: false, installed: null, asked: null } });
    t.b.press(1, 'offer');
    t.sent.pop();
    await ask(t, 3);
    await vi.waitFor(() => expect(t.offer).toHaveBeenCalledTimes(3));
    await t.close({ saved: false, installed: null, asked: '1.3.0' });
    expect(t.sent[2].msg.result).toEqual({ saved: false, installed: null, asked: '1.3.0' });
  });

  it('is shown one at a time', async () => {
    const t = page();
    await ask(t);
    await t.send(req(2, 'packages.offer', { file: zip }));
    await vi.waitFor(() => expect(t.sent.length).toBe(1));
    expect([t.sent[0].msg.id, code(t), t.offer.mock.calls.length]).toEqual([2, 'busy', 1]);
  });

  it('needs the permission, a press and a page', async () => {
    const without = page({ granted: ['notes.read'] });
    await ask(without);
    expect(without.sent[0].msg.error.data).toEqual({ code: 'consent_needed', permission: 'packages' });
    const unasked = page({ acted: () => false });
    await ask(unasked);
    expect(code(unasked)).toBe('no_click');
    const panel = page({ ui: { toast: vi.fn() } });
    await ask(panel);
    expect(code(panel)).toBe('not_here');
    for (const t of [without, unasked, panel]) expect(t.offer).not.toHaveBeenCalled();
  });

  it('has to be a zip, of up to 10 MB', async () => {
    const t = page();
    await ask(t, 1, { file: new Blob(['<html>']), name: 'a.zip' });
    expect(t.sent[0].msg.error).toMatchObject({ code: -32600, message: expect.stringMatching(/10 MB/) });
    const big = new Blob(['PK\x03\x04', new Uint8Array(10 * 1024 * 1024)]);
    for (const not of [new Blob([]), new Blob(['PK']), new Blob(['PK\x05\x06']), big, 'PK\x03\x04', null, undefined]) expect(await isPackage(not)).toBe(false);
    expect(await isPackage(zip)).toBe(true);
    expect(t.offer).not.toHaveBeenCalled();
  });

  it('is saved under a plain name', () => {
    expect(packageName('water-1.3.0.zip')).toBe('water-1.3.0.zip');
    expect(packageName('Water tracker 1.3.0')).toBe('Water-tracker-1.3.0.zip');
    expect(packageName('水分 記録.ZIP')).toBe('水分-記録.zip');
    expect(packageName('..\\../evil.exe\u202e')).toBe('evil.exe.zip');
    for (const none of ['', '.zip', '...', '/', undefined, 7]) expect(packageName(none)).toBe('module.zip');
    expect(packageName('板'.repeat(200))).toBe(`${'板'.repeat(76)}.zip`);
  });
});

describe('the gallery of a module', () => {
  const words = { kind: 'deck', title: '  Words ', content: { cards: [1] } };
  const page = (over = {}) => {
    const closes = [];
    const opens = () => vi.fn(() => new Promise((resolve) => closes.push(resolve)));
    const ui = { toast: vi.fn(), share: opens(), report: opens() };
    const t = setup({ granted: ['gallery'], ui, ...over });
    return { ...t, ui, close: async (answer) => (closes.shift()(answer), await new Promise((r) => setTimeout(r, 0))) };
  };
  const code = (t) => t.sent.at(-1).msg.error?.data?.code;

  it('takes nothing in that the person did not see in the app’s window', async () => {
    const t = page();
    await t.send(req(1, 'gallery.share', words));
    expect(t.ui.share).toHaveBeenCalledWith(expect.objectContaining({ title: 'Words', content: { cards: [1] } }));
    expect([t.sent, t.call.mock.calls]).toEqual([[], []]);
    await t.send(req(2, 'gallery.report', { id: 'a' }));
    expect(code(t)).toBe('busy');
    await t.close({ id: 'a', revision: 1, more: 'not for the module' });
    expect(t.sent[1].msg).toMatchObject({ id: 1, result: { id: 'a', revision: 1 } });
    await t.send(req(3, 'gallery.share', { ...words, id: 'a' }));
    await t.close(null);
    expect(t.sent[2].msg).toMatchObject({ id: 3, result: null });
    t.b.press(1, 'report');
    for (const sent of [true, undefined]) {
      await t.send(req(4, 'gallery.report', { id: 'a', title: 'Words', more: 1 }));
      await t.close(sent);
      expect(t.sent.at(-1).msg.result).toBe(!!sent);
    }
    expect(t.ui.report).toHaveBeenCalledWith({ id: 'a', title: 'Words' });
  });

  it('needs the permission, a page, and a press for what others see', async () => {
    for (const [over, wanted] of [[{ granted: [] }, 'consent_needed'], [{ ui: { toast: vi.fn() } }, 'not_here'], [{ acted: () => false }, 'no_click']]) {
      const t = page(over);
      for (const method of ['gallery.share', 'gallery.report']) {
        await t.send(req(1, method, { ...words, id: 'a' }));
        expect([method, code(t)]).toEqual([method, wanted]);
      }
    }
    const unasked = page({ acted: () => false });
    await unasked.send(req(1, 'gallery.take', { id: 'a' }));
    await unasked.send(req(2, 'gallery.remove', { id: 'a' }));
    expect(unasked.call.mock.calls).toEqual([['gallery.take', { id: 'a' }]]);
    expect(code(unasked)).toBe('no_click');
    expect(['gallery.share', 'gallery.report'].some((name) => name in SERVER_METHODS)).toBe(false);
  });

  it('gets what can be kept, and the module hears what can not', () => {
    const all = { ...words, title: '猫'.repeat(81), description: null, title_localized: { ja: ' ことば ' }, languages: ['en', 'ja', 'en'], other: 1 };
    expect(itemToShare(all)).toEqual({ kind: 'deck', title: '猫'.repeat(80), title_localized: { ja: 'ことば' }, description: '', description_localized: {}, languages: ['en', 'ja'], card: {}, content: { cards: [1] } });
    expect(itemToShare({ ...words, id: 'a', key: 'deck-1' })).toMatchObject({ id: 'a', key: 'deck-1' });
    const loop = {};
    loop.loop = loop;
    const wrongs = [{ id: '../x' }, { key: 'my deck' }, { key: 5 }, { kind: 'My deck' }, { kind: undefined }, { title: ' ' }, { title: 5 }, { description: {} }, { title_localized: { ja: 1 } }, { title_localized: ['x'] }, { languages: 'en' }, { languages: ['<b>'] }, { languages: [['en']] }, { languages: Array(31).fill('en') }, { card: [] }, { content: undefined }, { content: loop }];
    for (const wrong of wrongs) expect(() => itemToShare({ ...words, ...wrong }), JSON.stringify(Object.keys(wrong))).toThrow(/^"/);
    expect(() => itemToShare()).toThrow();
  });

  it('is called what the person wrote, for all who have it in that language', () => {
    const all = { ...words, title_localized: { en: 'Words of Mina', ja: 'ことば' }, description_localized: { en: 'For Mina' } };
    const { title_localized, description_localized } = itemToShare({ ...all, languages: ['en', 'ja'] });
    expect([title_localized, description_localized]).toEqual([{ ja: 'ことば' }, {}]);
    expect(itemToShare(all).title_localized).toEqual(all.title_localized); // (nobody said which one that is)
  });

  it('asks nobody about what the server wouldn’t take', async () => {
    const t = page();
    // (With the two quotes around it.)
    for (const fits of ['x'.repeat(300 * 1024 - 2), '猫'.repeat(100 * 1024 - 1)]) expect(itemToShare({ ...words, content: fits }).content).toBe(fits);
    for (const more of [{ content: 'x'.repeat(300 * 1024) }, { content: '猫'.repeat(100 * 1024) }, { card: { text: 'x'.repeat(6 * 1024) } }]) {
      await t.send(req(1, 'gallery.share', { ...words, ...more }));
      expect(code(t)).toBe('too_big');
    }
    await t.send(req(2, 'gallery.report', { id: '..' }));
    expect(t.sent.at(-1).msg.error.code).toBe(-32600);
    expect([t.ui.share.mock.calls, t.ui.report.mock.calls]).toEqual([[], []]);
  });

  it('leads to one of them by the address of the page', () => {
    expect(['?gallery=a-1&x=2', '?gallery=', '?gallery=../x', `?gallery=${'a'.repeat(65)}`, ''].map(pageContext)).toEqual([{ gallery: 'a-1' }, {}, {}, {}, {}]);
  });
});
