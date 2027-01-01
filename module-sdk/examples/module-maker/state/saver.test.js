// @vitest-environment jsdom
// How projects are kept: when the page goes, on two devices, with a server that fails, and after they were deleted.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const copy = (v) => JSON.parse(JSON.stringify(v));
const server = { kept: new Map(), fails: null, calls: [], count: 0 };
const error = (code, data = {}) => Object.assign(new Error(code), { code, data });
/** What the SDK's storage does, as one device has it. Everything is asked for at once, and answered a moment later. */
const storage = {
  ask(method, key, run) {
    server.calls.push(`${method} ${key}`);
    const why = typeof server.fails === 'function' ? server.fails(method, key) : server.fails;
    let answer;
    try {
      if (why) throw why;
      const result = copy(run());
      answer = () => result;
    } catch (e) {
      answer = () => Promise.reject(e);
    }
    return new Promise((done) => setTimeout(done, 20)).then(answer);
  },
  entry: (key) => storage.ask('get', key, () => server.kept.get(key) || { value: null, updated_at: null }),
  get: (key) => storage.entry(key).then((r) => r.value),
  set: (key, value, { updatedAt } = {}) =>
    storage.ask('set', key, () => {
      const now = server.kept.get(key) || { value: null, updated_at: null };
      if (updatedAt !== undefined && updatedAt !== now.updated_at) throw error('conflict', copy(now));
      const at = new Date(Date.now() + ++server.count).toISOString();
      server.kept.set(key, { value: copy(value), updated_at: at });
      return { updated_at: at };
    }),
  delete: (key) => storage.ask('delete', key, () => server.kept.delete(key)),
  list: (prefix = '') => storage.ask('list', prefix, () => ({ items: [...server.kept].filter(([key]) => key.startsWith(prefix)).map(([key, v]) => ({ key, size: JSON.stringify(v.value).length, updated_at: v.updated_at })), used: 1, limit: 2 })),
};
vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage }));

/** The maker in one window. */
async function device() {
  vi.resetModules();
  const [{ makeEditor }, saver, store, model] = [await import('./history.js'), await import('./saver.js'), await import('./store.js'), await import('../model/project.js')];
  const open = async (key) => {
    const found = await saver.openProject(key);
    const editor = makeEditor(found.project);
    const said = [];
    const states = [];
    const it = saver.makeSaver({ key, editor, ...found, onState: (s) => states.push(s), say: (what) => said.push(what) });
    return { editor, said, states, saver: it, close: it.start(), name: (name) => editor.change((p) => ({ ...p, name })) };
  };
  return { open, store, newProject: model.newProject };
}
/** The name of the project that is kept under this key. */
async function nameIn(key) {
  const { store } = await device();
  return (await store.readProject(key)).project.name;
}
const wait = (ms = 3000) => vi.advanceTimersByTimeAsync(ms);
/** What comes of a promise while time goes by. */
async function go(promise, ms = 500) {
  let result;
  let wrong;
  promise.then((v) => (result = { v }), (e) => (wrong = e));
  for (let i = 0; i < ms / 10 && !result && !wrong; i++) await vi.advanceTimersByTimeAsync(10);
  if (wrong) throw wrong;
  return result.v;
}
const show = (state) => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  // (Packing and unpacking isn't made of timers.)
  vi.stubGlobal('CompressionStream', undefined);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  Object.assign(server, { kept: new Map(), fails: null, calls: [], count: 0 });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a project that is open', () => {
  it('is saved a moment after it changed, once for several changes', async () => {
    const a = await device();
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    const one = await go(a.open(key));
    server.calls = [];
    for (const name of ['T', 'Tw', 'Two']) one.name(name);
    expect(one.states.at(-1)).toBe('saving');
    await wait();
    expect(server.calls.filter((c) => c === `set p:${key}`)).toHaveLength(1);
    expect(one.states.at(-1)).toBe('saved');
    expect(await go(nameIn(key))).toBe('Two');
    one.close();
  });
  it('is saved when it was changed back to how it is kept', async () => {
    const a = await device();
    const key = await go(a.store.addProject(a.newProject()));
    const one = await go(a.open(key));
    one.name('Other');
    one.editor.undo();
    expect(one.states.at(-1)).toBe('saved');
    server.calls = [];
    await wait();
    expect(server.calls).not.toContain(`set p:${key}`);
    one.close();
  });
  it('is saved when something is undone after it was closed', async () => {
    const a = await device();
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    const one = await go(a.open(key));
    one.name('Two');
    one.close();
    await wait();
    one.editor.undo(); // (the "Undo" of a message that is still there)
    await wait();
    expect(await go(nameIn(key))).toBe('One');
    one.editor.redo();
    await wait();
    const again = await go(a.open(key));
    expect(again.editor.project.name).toBe('Two');
    one.editor.undo(); // (it is open again, and goes on as it is)
    await wait();
    expect(again.said).toEqual([]);
    expect(await go(nameIn(key))).toBe('Two');
    again.close();
  });
  it('is sent at once when the page goes, with its card', async () => {
    const a = await device();
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    await go(a.store.index.load());
    await wait();
    const one = await go(a.open(key));
    one.name('The last words');
    window.dispatchEvent(new Event('pagehide'));
    // (Nobody is there to wait for anything.)
    expect(server.kept.get(`p:${key}`).value.json).toContain('The last words');
    expect(server.kept.get('projects').value[key].name).toBe('The last words');
    await wait();
    // (It was only put away: what comes after that isn't another device's.)
    one.name('And more');
    await wait();
    expect([one.said, await go(nameIn(key))]).toEqual([[], 'And more']);
    one.close();
  });
  it('is saved at once by who goes for another window, or for the keys that load the app again', async () => {
    const a = await device();
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    const one = await go(a.open(key));
    await wait();
    for (const [name, event] of [['Two', new Event('blur')], ['Three', new KeyboardEvent('keydown', { key: 'r', ctrlKey: true })], ['Four', new KeyboardEvent('keydown', { key: 'F5' })]]) {
      one.name(name);
      window.dispatchEvent(event);
      await wait(300); // (and not only after a second and more)
      expect(await go(nameIn(key))).toBe(name);
    }
    one.close();
  });
  it('goes on with what was not saved yet when it is closed and opened again', async () => {
    const a = await device();
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    const one = await go(a.open(key));
    one.name('Two');
    one.close();
    const two = await go(a.open(key));
    expect(two.editor.project.name).toBe('Two');
    server.fails = error('network');
    two.name('Three');
    two.close();
    await wait(100);
    const three = await go(a.open(key));
    expect(three.editor.project.name).toBe('Three');
    expect(three.states.at(-1)).toBe('saving');
    server.fails = null;
    await wait(20_000);
    expect([three.states.at(-1), three.said, await go(nameIn(key))]).toEqual(['saved', [], 'Three']);
    expect(server.calls.filter((c) => c.startsWith('set v:'))).toEqual([]);
    three.close();
  });
  it('is tried again while that fails, and says so once', async () => {
    const a = await device();
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    const one = await go(a.open(key));
    server.fails = error('network');
    one.name('Two');
    await wait(35_000);
    expect([one.said, one.states.at(-1)]).toEqual([['failed'], 'failed']);
    server.fails = error('storage_full');
    await wait(20_000);
    expect(one.said).toEqual(['failed', 'failed']);
    server.fails = null;
    await wait(12_000);
    expect([one.states.at(-1), await go(nameIn(key))]).toEqual(['saved', 'Two']);
    one.close();
  });
});

describe('a project on two devices', () => {
  it('takes in what the other one did when one comes back to it', async () => {
    const [a, b] = [await device(), await device()];
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    const [one, two] = [await go(a.open(key)), await go(b.open(key))];
    two.name('From the phone');
    await wait(20_000);
    show('visible');
    await wait();
    expect([one.editor.project.name, one.said, one.states.at(-1)]).toEqual(['From the phone', ['newer'], 'saved']);
    one.name('And back');
    await wait();
    expect([await go(nameIn(key)), one.said]).toEqual(['And back', ['newer']]);
    one.close();
    two.close();
  });
  it('keeps both when both changed it, and the packed ones stay', async () => {
    const [a, b] = [await device(), await device()];
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    for (const version of ['1.0.0', '1.1.0']) await go(a.store.keepVersion(key, { ...a.newProject({ name: 'One' }), version }));
    const [one, two] = [await go(a.open(key)), await go(b.open(key))];
    for (let i = 0; i < 12; i++) {
      const from = i % 2 ? one : two;
      from.name(`Turn ${i}`);
      await wait(70_000);
    }
    expect(one.said).toContain('other');
    expect(await go(nameIn(key))).toBe('Turn 11');
    const versions = await go(a.store.versionsOf(key));
    expect(versions.filter((v) => v.packed).map((v) => v.version)).toEqual(['1.1.0', '1.0.0']);
    expect(versions.filter((v) => !v.packed)).toHaveLength(3);
    expect((await go(a.store.openVersion(versions[0].key))).name).toBe('Turn 10');
    one.close();
    two.close();
  });
  it('does not write over the other one while that can not be kept', async () => {
    const [a, b] = [await device(), await device()];
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    const [one, two] = [await go(a.open(key)), await go(b.open(key))];
    two.name('Theirs');
    await wait();
    server.fails = (method, which) => method === 'set' && which.startsWith('v:') && error('storage_full');
    one.name('Mine');
    await wait();
    expect([await go(nameIn(key)), one.said]).toEqual(['Theirs', ['failed']]);
    server.fails = null;
    await wait(12_000);
    expect([await go(nameIn(key)), one.said]).toEqual(['Mine', ['failed', 'other']]);
    one.close();
    two.close();
  });
  it('is there again when it was deleted on the one and is worked on at the other', async () => {
    const [a, b] = [await device(), await device()];
    await go(a.store.index.load());
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    await wait();
    const two = await go(b.open(key));
    await go(a.store.removeProject(key));
    await wait();
    expect(server.kept.has(`p:${key}`)).toBe(false);
    two.name('Two');
    await wait();
    expect([two.said, two.states.at(-1), await go(nameIn(key))]).toEqual([['back'], 'saved', 'Two']);
    expect(server.kept.get('projects').value[key]).toMatchObject({ name: 'Two' });
    two.close();
  });
});

describe('the first page', () => {
  it('keeps what it knows of a project that is opened before it was read', async () => {
    const a = await device();
    await go(a.store.index.load());
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    await go(a.store.keepVersion(key, a.newProject({ name: 'One', version: '1.2.0' })));
    await wait();
    const b = await device();
    const one = await go(b.open(key));
    one.name('Two');
    await wait();
    expect(server.kept.get('projects').value[key]).toMatchObject({ name: 'Two', packed: '1.2.0' });
    one.close();
  });
  it('knows at once that one goes out, and forgets it when nobody took it', async () => {
    const a = await device();
    await go(a.store.index.load());
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    const first = a.store.packAs(key, a.newProject({ name: 'One', version: '1.0.0' }));
    await go(first.done);
    expect([server.kept.get('projects').value[key].packed, (await go(a.store.versionsOf(key))).map((v) => v.version)]).toEqual(['1.0.0', ['1.0.0']]);
    const second = a.store.packAs(key, a.newProject({ name: 'Two', version: '1.1.0' }));
    await go(second.takeBack());
    const again = a.store.packAs(key, a.newProject({ name: 'Two', version: '1.0.0' }));
    await go(again.takeBack());
    await wait();
    const versions = await go(a.store.versionsOf(key));
    expect([server.kept.get('projects').value[key].packed, versions.map((v) => v.version), (await go(a.store.openVersion(versions[0].key))).name]).toEqual(['1.0.0', ['1.0.0'], 'One']);
  });
  it('still has a project that could not be deleted, and it can be worked on', async () => {
    const a = await device();
    await go(a.store.index.load());
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    server.fails = (method) => method === 'delete' && error('network');
    await expect(go(a.store.removeProject(key))).rejects.toThrow();
    expect(a.store.index.value[key].name).toBe('One');
    server.fails = null;
    const one = await go(a.open(key));
    one.name('Two');
    await wait();
    expect(await go(nameIn(key))).toBe('Two');
    one.close();
  });
  it('brings one back with its versions', async () => {
    const a = await device();
    await go(a.store.index.load());
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    await go(a.store.keepVersion(key, a.newProject({ name: 'One' })));
    const back = await go(a.store.removeProject(key));
    await wait();
    expect([...server.kept.keys()]).toEqual(['projects']);
    await go(back());
    expect([await go(nameIn(key)), (await go(a.store.versionsOf(key))).length, a.store.index.value[key].name]).toEqual(['One', 1, 'One']);
  });
  it('finds one whose card was lost', async () => {
    const a = await device();
    const key = await go(a.store.addProject(a.newProject({ name: 'One' })));
    server.kept.delete('projects');
    const b = await device();
    await go(b.store.index.load());
    await go(b.store.room());
    expect(b.store.index.value[key]).toBe(undefined); // (it may be on its way)
    await wait(120_000);
    await go(b.store.room());
    expect(b.store.index.value[key]).toMatchObject({ name: 'One', places: ['page'] });
  });
});
