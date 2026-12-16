import { describe, expect, it, vi } from 'vitest';
import { connectModule, safeAppPath, SERVER_METHODS } from './bridge';
import { customNav, missingConsent } from './info';

function setup(over = {}) {
  const sent = [];
  const win = { postMessage: (msg, origin) => sent.push({ msg, origin }) };
  const frame = { contentWindow: win };
  let listener = null;
  const target = { addEventListener: (_, fn) => (listener = fn), removeEventListener: () => (listener = null) };
  const ui = { toast: vi.fn(), openNote: vi.fn(), navigate: vi.fn() };
  const call = vi.fn(async (method) => ({ result: { method } }));
  const onHello = vi.fn();
  const b = connectModule({ frame, module: { id: 'kanban', name: 'Kanban', version: '1.0.0' }, theme: { mode: 'light' }, granted: ['notes.read'], call, ui, onHello, target, ...over });
  const send = async (data, source = win) => {
    listener({ source, data });
    await new Promise((r) => setTimeout(r, 0));
  };
  return { b, sent, send, ui, call, onHello, win, get listener() { return listener; } };
}

const req = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });

describe('module bridge', () => {
  it('says hello with the host API, theme and permissions', async () => {
    const t = setup();
    await t.send(req(1, 'host.hello'));
    expect(t.onHello).toHaveBeenCalled();
    expect(t.sent[0].msg).toMatchObject({ jsonrpc: '2.0', id: 1, result: { hostApi: 1, theme: { mode: 'light' }, granted: ['notes.read'] } });
    expect(t.sent[0].origin).toBe('*');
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
    expect(t.sent[3].msg.error.code).toBe(-32601);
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

  it('sends theme changes and stops listening when disposed', async () => {
    const t = setup();
    t.b.theme({ mode: 'dark' });
    expect(t.sent[0].msg).toEqual({ jsonrpc: '2.0', method: 'host.theme', params: { mode: 'dark' } });
    t.b.dispose();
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
