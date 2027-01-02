// What was chosen in Settings > Appearance, on several devices of one person and in several windows: each device with its own
// storage, clock and sign-in, and a server that keeps the newest change as Notes-backend does.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const HOUR = 3_600_000;
const START = Date.UTC(2027, 0, 5, 12);
const plain = (o) => (o === undefined ? o : JSON.parse(JSON.stringify(o)));
const fail = (status) => Object.assign(new Error(`${status}`), { status });

let here; // the device in use
let accounts; // on the server: user id -> { at, look }
let born; // and when they were made
let knows; // whether the server has heard of Appearance
let offline;
let refuses; // the status that the server answers everything with
let during; // runs while a request is under way
let requests;
let clock; // the time it really is (fake timers move it)

function serverKeeps(id, { at, look, changed }) {
  const kept = accounts[id];
  const when = Math.min(at, kept ? Math.max(clock(), kept.at + 1) : clock());
  const only = (o, fits) => Object.fromEntries(Object.entries(o).filter(([k]) => fits(k)));
  const all = kept ? { ...only(kept.look, (k) => !changed.includes(k)), ...only(look, (k) => changed.includes(k)) } : look;
  if (!kept || when > kept.at) accounts[id] = plain({ at: when, look: all });
  return plain(accounts[id]);
}

/** A phone or a computer. ahead: how far its clock is off. */
const device = (stored = {}, { ahead = 0, account = 1 } = {}) => ({ disk: new Map(Object.entries(stored)), ahead, account, windows: [], full: false, blocked: false });

/** Opens the app there, in one more window. */
async function open(dev, { signIn = true } = {}) {
  vi.resetModules();
  here = dev;
  const win = { asleep: false, heard: {}, drawn: 0 };
  const listen = (name, fn) => (win.heard[name] = fn);
  vi.stubGlobal('window', { addEventListener: listen });
  vi.stubGlobal('document', { addEventListener: listen, visibilityState: 'visible' });
  let signOut;
  let subscribe;
  vi.doMock('react', () => ({ useSyncExternalStore: (fn) => (subscribe = fn) }));
  vi.doMock('./session', () => ({ signedInAccount: () => dev.account, onSignOut: (_, fn) => (signOut = fn) }));
  vi.doMock('./api', () => ({
    api: async (path, { method, body }) => {
      const id = dev.account;
      const sent = plain(body);
      requests.push([`${method} ${path}`, sent]);
      await null; // (it takes a moment)
      await during?.();
      here = dev;
      if (offline) throw fail(0);
      if (!knows || refuses) throw fail(refuses || 404);
      return serverKeeps(id, sent);
    },
  }));
  const store = await import('./appearance');
  store.useAppearance();
  subscribe(() => win.drawn++);
  const on = (fn) => (...args) => ((here = dev), fn(...args));
  Object.assign(win, {
    set: on(store.setAppearance),
    get: on(store.getAppearance),
    look: on(() => Object.fromEntries(Object.entries(store.getAppearance()).filter(([k, v]) => v !== store.DEFAULTS[k]))),
    synced: on(store.sendAppearance), // App.jsx does it after every sync
    /** The answer to GET /api/auth/me, or an earlier one (`known`; old: of the last time), as AuthContext passes it on. */
    me: on((known, old) => !offline && store.accountAppearance({ id: dev.account, created_at: born[dev.account], ...(knows && { appearance: plain(known ?? accounts[dev.account]) ?? null }) }, old)),
    signOut: on(async () => {
      await signOut();
      dev.account = null;
      store.accountAppearance(null);
    }),
    signIn: on((id) => {
      dev.account = id;
      win.me();
    }),
    wake: on(() => {
      win.asleep = false;
      win.heard.visibilitychange({});
    }),
    close: () => dev.windows.splice(dev.windows.indexOf(win), 1),
  });
  dev.windows.push(win);
  if (signIn) win.me();
  return win;
}
const kept = (dev) => JSON.parse(dev.disk.get('notes.appearance'));
const pass = (ms = 1000) => vi.advanceTimersByTimeAsync(ms);
const takes = (ms) => new Promise((done) => setTimeout(done, ms)); // (for what happens during a request)
/** Half an hour in which the app is open: it syncs every minute, and the account is asked for again. */
async function halfAnHour(...windows) {
  for (let i = 0; i < 30; i++) {
    for (const w of windows) {
      w.me();
      w.synced();
    }
    await pass(60_000);
  }
}

vi.stubGlobal('localStorage', {
  getItem: (k) => {
    if (here.blocked) throw new Error('blocked');
    return here.disk.get(k) ?? null;
  },
  setItem: (k, v) => {
    if (here.blocked || here.full) throw new Error('QuotaExceededError');
    here.disk.set(k, v);
    tell(k);
  },
  removeItem: (k) => {
    if (here.blocked) throw new Error('blocked');
    if (here.disk.delete(k)) tell(k);
  },
});
/** The windows of the device hear of it, a moment later. (Not the one that did it, but to hear of that does no harm.) */
function tell(key) {
  const { windows } = here;
  setTimeout(() => windows.forEach((w) => !w.asleep && w.heard.storage({ key })), 0);
}

beforeEach(() => {
  vi.useFakeTimers({ now: START });
  // Timers of the app run on the device that started them.
  const start = globalThis.setTimeout;
  vi.stubGlobal('setTimeout', (fn, ms, ...args) => {
    const dev = here;
    return start(() => ((here = dev), fn(...args)), ms);
  });
  clock = Date.now.bind(Date);
  vi.spyOn(Date, 'now').mockImplementation(() => clock() + (here?.ahead || 0));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  [accounts, born, requests, knows, offline, refuses, during] = [{}, {}, [], true, false, 0, null];
});
afterEach(async () => {
  await pass(700);
  expect(vi.getTimerCount()).toBe(0); // nothing that goes on by itself
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('a look on all devices', () => {
  it('asks for nothing while nothing is chosen', async () => {
    const phone = await open(device());
    await halfAnHour(phone);
    expect([phone.look(), requests, phone.drawn]).toEqual([{}, [], 0]);
  });

  it('is sent once, with only what was changed, and is there on the others', async () => {
    const [a, b] = [device(), device()];
    const [phone, laptop] = [await open(a), await open(b)];
    for (const accent of ['red', '#123456', 'blue']) {
      phone.set({ accent });
      await pass(100);
    }
    phone.set({ tinted: true, font: 'roboto' });
    await pass();
    expect(requests).toEqual([['PUT /api/me/appearance', { at: START + 300, look: { accent: 'blue', tinted: true }, changed: ['accent', 'tinted'] }]]);
    await halfAnHour(phone, laptop);
    expect([requests.length, laptop.look(), phone.look()]).toEqual([1, { accent: 'blue', tinted: true }, { accent: 'blue', tinted: true }]);
    // The same object until something changes: every redraw makes a whole theme.
    const before = laptop.get();
    laptop.me();
    laptop.set({ accent: 'blue' });
    await pass();
    expect([laptop.get() === before, laptop.drawn, requests.length]).toEqual([true, 1, 1]);
  });

  it('keeps the theme and the text size to the device', async () => {
    const dev = device();
    const phone = await open(dev);
    phone.set({ theme: 'dark', textSize: 125 });
    await pass();
    expect([requests, phone.look()]).toEqual([[], { theme: 'dark', textSize: 125 }]);
    expect([dev.disk.get('notes.theme'), dev.disk.get('notes.textSize')]).toEqual(['dark', '125']);
    expect((await open(dev)).look()).toEqual({ theme: 'dark', textSize: 125 });
  });

  it('can be as it was at the start again, on the others too', async () => {
    const [phone, laptop] = [await open(device()), await open(device())];
    phone.set({ accent: 'red', noteFont: 'literata', theme: 'dark', textSize: 150 });
    await pass();
    laptop.me();
    laptop.set({ accent: 'amber', tinted: false, black: false, font: 'roboto', noteFont: 'app', spacing: 'default', theme: 'system', textSize: 100, sync: true });
    await pass();
    expect(accounts[1].look).toEqual({});
    phone.me();
    expect([laptop.look(), phone.look()]).toEqual([{}, { theme: 'dark', textSize: 150 }]);
  });

  it('keeps what a newer version of the app chose, and sends it back', async () => {
    accounts[1] = { at: 5, look: { corners: 'round', font: 'futura', size: 4 } };
    const phone = await open(device());
    phone.set({ accent: 'teal' });
    await pass();
    expect(accounts[1].look).toEqual({ corners: 'round', font: 'futura', size: 4, accent: 'teal' });
  });
});

describe('changes that cross', () => {
  it('made offline go up when the app is back, also when it was closed in between', async () => {
    const dev = device();
    const phone = await open(dev);
    offline = true;
    phone.set({ accent: 'red' });
    await pass();
    phone.close();
    const again = await open(dev);
    expect(again.look()).toEqual({ accent: 'red' });
    await halfAnHour(again);
    offline = false;
    again.me();
    await pass();
    expect([accounts[1].look, kept(dev).sent === kept(dev).at]).toEqual([{ accent: 'red' }, true]);
  });

  it('made offline do not undo what was chosen elsewhere since', async () => {
    const [phone, laptop] = [await open(device()), await open(device())];
    offline = true;
    phone.set({ accent: 'red' });
    await pass();
    offline = false;
    laptop.set({ font: 'inter' });
    await pass();
    phone.synced(); // before it asked for the account
    await pass();
    expect([phone.look(), accounts[1].look]).toEqual([{ font: 'inter' }, { font: 'inter' }]);
  });

  it('leave alone what was chosen on another device a moment ago', async () => {
    const [phone, laptop] = [await open(device()), await open(device())];
    for (const app of [phone, laptop]) app.set({ font: 'inter' });
    await pass();
    for (const app of [phone, laptop]) app.me();
    phone.set({ accent: 'blue', font: 'roboto' });
    await pass();
    expect(laptop.look()).toEqual({ font: 'inter' }); // it hasn't heard of that
    laptop.set({ spacing: 'relaxed' });
    await pass();
    phone.me();
    expect([phone.look(), laptop.look()]).toEqual(Array(2).fill({ accent: 'blue', spacing: 'relaxed' }));
    // The same, with one more change while the request is under way.
    phone.set({ accent: 'red', tinted: true });
    await pass();
    during = () => {
      during = null;
      laptop.set({ tinted: false, black: true });
    };
    laptop.set({ accent: 'green' });
    await pass(5000);
    phone.me();
    expect([phone.look(), laptop.look()]).toEqual(Array(2).fill({ accent: 'green', spacing: 'relaxed', tinted: true, black: true }));
  });

  it('on a device whose clock is behind count like any other', async () => {
    const [phone, laptop] = [await open(device({}, { ahead: -HOUR })), await open(device())];
    laptop.set({ accent: 'blue' });
    await pass();
    phone.me();
    phone.set({ accent: 'green' });
    await pass();
    laptop.me();
    expect([phone.look(), laptop.look()]).toEqual([{ accent: 'green' }, { accent: 'green' }]);
  });

  it('on a device whose clock is ahead are sent once, and give way to later ones', async () => {
    const dev = device({}, { ahead: 24 * HOUR });
    const [phone, laptop] = [await open(dev), await open(device())];
    phone.set({ accent: 'red' });
    await pass();
    expect(kept(dev)).toMatchObject({ at: accounts[1].at, sent: accounts[1].at });
    await halfAnHour(phone);
    expect(requests.length).toBe(1);
    laptop.set({ accent: 'blue' });
    await pass();
    phone.me();
    expect(phone.look()).toEqual({ accent: 'blue' });
    for (const accent of ['pink', 'teal']) {
      phone.set({ accent });
      await pass();
    }
    expect([accounts[1].look, phone.look(), requests.length]).toEqual([{ accent: 'teal' }, { accent: 'teal' }, 4]);
  });

  it.each([['right', 0], ['behind', -HOUR], ['ahead', HOUR]])('made while a request is under way stay and go up next (clock: %s)', async (_, ahead) => {
    const [phone, laptop] = [await open(device({}, { ahead })), await open(device())];
    during = async () => {
      during = null;
      await takes(50);
      phone.set({ accent: 'green' });
      await takes(50);
      phone.set({ accent: 'teal' });
    };
    phone.set({ accent: 'red' });
    await pass(5000);
    expect([phone.look(), accounts[1].look, requests.map(([, b]) => b.look.accent)]).toEqual([{ accent: 'teal' }, { accent: 'teal' }, ['red', 'teal']]);
    await halfAnHour(phone, laptop);
    expect([laptop.look(), requests.length]).toEqual([{ accent: 'teal' }, 2]);
  });

  it('are not sent over and over while a colour is being dragged', async () => {
    const phone = await open(device());
    during = () => takes(100);
    for (let i = 10; i < 60; i++) {
      phone.set({ accent: `#1111${i}` });
      await pass(i === 30 ? 700 : 50); // (one stop in between)
    }
    await pass(5000);
    expect([requests.length, accounts[1].look]).toEqual([2, { accent: '#111159' }]);
  });

  it('are not undone by what the account was before', async () => {
    const dev = device();
    const phone = await open(dev);
    phone.set({ accent: 'red' });
    await pass();
    const before = plain(accounts[1]);
    phone.set({ accent: 'blue' });
    phone.me(before); // asked before, answered now
    await pass();
    expect([phone.look(), accounts[1].look]).toEqual([{ accent: 'blue' }, { accent: 'blue' }]);
    requests = [];
    const again = await open(dev, { signIn: false });
    again.me(before, true); // what was kept of the account since the last time
    again.synced();
    await pass();
    expect([again.look(), requests]).toEqual([{ accent: 'blue' }, []]);
  });

  it('take in a newer one that comes while an older is on its way', async () => {
    const dev = device();
    const phone = await open(dev);
    phone.set({ accent: 'red' });
    during = () => {
      during = null;
      accounts[1] = { at: clock() + 1, look: { accent: 'blue' } };
      phone.me();
    };
    await pass(5000);
    await halfAnHour(phone);
    expect([phone.look(), accounts[1].look, requests.length]).toEqual([{ accent: 'blue' }, { accent: 'blue' }, 1]);
  });
});

describe('accounts and signing out', () => {
  it('someone else gets their own look, and nothing of the one before', async () => {
    accounts[2] = { at: 7, look: { accent: 'purple' } };
    const dev = device();
    const app = await open(dev);
    offline = true;
    app.set({ accent: 'red', theme: 'dark', sync: true });
    await pass();
    await app.signOut();
    offline = false;
    expect(app.look()).toEqual({ accent: 'red', theme: 'dark' }); // pages without an account look as they did
    app.signIn(2);
    await halfAnHour(app);
    expect(app.look()).toEqual({ accent: 'purple', theme: 'dark' });
    app.signIn(3);
    await halfAnHour(app);
    expect([app.look(), accounts]).toEqual([{ theme: 'dark' }, { 2: { at: 7, look: { accent: 'purple' } } }]);
  });

  it('one that has the number of a deleted account gets nothing of that', async () => {
    born = { 1: '2027-01-01T00:00:00Z' };
    const app = await open(device());
    app.set({ accent: 'red', sync: false });
    await app.signOut();
    born[1] = '2027-01-05T13:00:00Z';
    app.signIn(1);
    await halfAnHour(app);
    expect([app.look(), accounts]).toEqual([{}, {}]);
  });

  it('finds what only this device has of it after somebody else was here', async () => {
    accounts = { 1: { at: 5, look: { accent: 'green' } }, 2: { at: 7, look: { accent: 'purple' } } };
    const dev = device();
    const app = await open(dev);
    app.set({ sync: false });
    app.set({ accent: 'red' });
    await app.signOut();
    app.signIn(2);
    offline = true;
    app.set({ tinted: true });
    await app.signOut();
    offline = false;
    app.signIn(3);
    await app.signOut();
    app.signIn(1);
    expect(app.look()).toEqual({ accent: 'red', sync: false });
    await app.signOut();
    app.signIn(2);
    await pass();
    expect([app.look(), accounts[1].look, accounts[2].look]).toEqual([{ accent: 'purple', tinted: true }, { accent: 'green' }, { accent: 'purple', tinted: true }]);
    await app.signOut();
    app.signIn(1);
    app.set({ sync: true, accent: 'teal' });
    await app.signOut();
    app.signIn(2);
    expect([dev.disk.has('notes.appearance.others'), accounts[1].look]).toEqual([false, { accent: 'teal' }]);
  });

  it('an answer for the one before is thrown away', async () => {
    const dev = device();
    const app = await open(dev);
    app.set({ accent: 'red' });
    during = () => {
      during = null;
      app.signIn(2);
    };
    await pass(5000);
    expect([app.look(), kept(dev), accounts[2]]).toEqual([{}, { user: 2, at: 0, sent: 0, look: {} }, undefined]);
  });

  it('a change is sent before the account goes', async () => {
    const app = await open(device());
    app.set({ accent: 'red' });
    await app.signOut();
    expect(accounts[1].look).toEqual({ accent: 'red' });
    await pass();
    expect(requests.length).toBe(1);
  });

  it('a change made while a request was under way, too', async () => {
    const app = await open(device());
    let out;
    during = async () => {
      during = null;
      app.set({ accent: 'blue' });
      out = app.signOut();
    };
    app.set({ accent: 'red' });
    await pass(700);
    await out;
    expect(accounts[1].look).toEqual({ accent: 'blue' });
  });

  it('a request that signing out cancels is made once more', async () => {
    const app = await open(device());
    let out;
    during = async () => {
      during = null;
      out = app.signOut();
      throw fail(0);
    };
    app.set({ accent: 'red' });
    await pass(700);
    await out;
    expect(accounts[1].look).toEqual({ accent: 'red' });
  });

  it('offline it goes up when the same account is back', async () => {
    const app = await open(device());
    offline = true;
    app.set({ accent: 'red' });
    await app.signOut();
    offline = false;
    app.synced(); // nobody is signed in
    expect([accounts[1], requests.length]).toEqual([undefined, 1]);
    app.signIn(1);
    await pass();
    expect([app.look(), accounts[1].look]).toEqual([{ accent: 'red' }, { accent: 'red' }]);
  });
});

describe('two windows', () => {
  it('look the same, and send a change once', async () => {
    const dev = device();
    const [one, two] = [await open(dev), await open(dev)];
    one.set({ accent: 'red', theme: 'dark' });
    await pass(1);
    expect(two.look()).toEqual({ accent: 'red', theme: 'dark' });
    await pass();
    two.set({ tinted: true });
    await pass();
    expect([one.look(), two.look()]).toEqual(Array(2).fill({ accent: 'red', tinted: true, theme: 'dark' }));
    await halfAnHour(one, two);
    expect([requests.length, accounts[1].look]).toEqual([2, { accent: 'red', tinted: true }]);
  });

  it('one that was asleep looks again, before anything else', async () => {
    const dev = device();
    const [one, two, three] = [await open(dev), await open(dev), await open(dev)];
    two.asleep = three.asleep = true;
    one.set({ accent: 'red', textSize: 110 });
    await pass();
    expect(two.look()).toEqual({});
    two.wake();
    expect(two.look()).toEqual({ accent: 'red', textSize: 110 });
    three.set({ black: true }); // pressed before it heard of anything
    await pass();
    expect(accounts[1].look).toEqual({ accent: 'red', black: true });
  });

  it('a change in one while the other sends goes up as the last', async () => {
    const dev = device();
    const [one, two] = [await open(dev), await open(dev)];
    during = async () => {
      during = null;
      two.set({ accent: 'blue' });
      await takes(10);
    };
    one.set({ accent: 'red' });
    await pass(5000);
    expect([one.look(), two.look(), accounts[1].look]).toEqual(Array(3).fill({ accent: 'blue' }));
    expect(kept(dev).at).toBe(kept(dev).sent);
  });
});

describe('a device that is not synced', () => {
  it('has a look of its own', async () => {
    const dev = device();
    const [phone, laptop] = [await open(dev), await open(device())];
    phone.set({ accent: 'red' });
    await pass();
    phone.set({ sync: false });
    phone.set({ accent: 'green' });
    laptop.me();
    laptop.set({ font: 'inter' });
    await halfAnHour(phone, laptop);
    const again = await open(dev);
    expect([phone.look(), again.look(), laptop.look()]).toEqual([{ accent: 'green', sync: false }, { accent: 'green', sync: false }, { accent: 'red', font: 'inter' }]);
    expect(requests.length).toBe(2);
  });

  it('takes the look of the others when it is synced again, unless its own is newer', async () => {
    const [phone, laptop] = [await open(device()), await open(device())];
    phone.set({ sync: false, accent: 'green' });
    await pass();
    laptop.set({ accent: 'blue' });
    await pass();
    phone.set({ sync: true });
    await pass();
    expect([phone.look(), accounts[1].look]).toEqual([{ accent: 'blue' }, { accent: 'blue' }]);
    phone.set({ sync: false });
    phone.set({ accent: 'pink' });
    await pass();
    phone.set({ sync: true });
    await pass();
    expect([phone.look(), accounts[1].look]).toEqual([{ accent: 'pink' }, { accent: 'pink' }]);
  });

  it('asks for it at once when nothing was changed here', async () => {
    const [phone, laptop] = [await open(device()), await open(device())];
    phone.set({ sync: false });
    laptop.set({ accent: 'blue' });
    await pass();
    phone.set({ sync: true });
    await pass(300);
    phone.synced(); // the notes, just then
    await pass();
    expect(phone.look()).toEqual({ accent: 'blue' });
  });

  it('asks for it once when nobody ever chose anything', async () => {
    const phone = await open(device());
    phone.set({ sync: false });
    phone.set({ sync: true });
    await pass();
    for (let i = 0; i < 5; i++) {
      phone.synced();
      await pass();
    }
    expect([phone.look(), requests.length]).toEqual([{}, 1]);
  });

  it('stays as it is when that was chosen while a request was under way', async () => {
    const phone = await open(device());
    accounts[1] = { at: START + 400, look: { accent: 'blue' } };
    during = () => phone.set({ sync: false });
    phone.set({ accent: 'red' });
    await pass(5000);
    expect(phone.look()).toEqual({ accent: 'red', sync: false });
  });
});

describe('a server that', () => {
  it('is from before all this is asked for nothing, and gets the look once it is a newer one', async () => {
    knows = false;
    const dev = device();
    const phone = await open(dev);
    phone.set({ accent: 'red' });
    await halfAnHour(phone);
    expect([phone.look(), requests]).toEqual([{ accent: 'red' }, []]);
    const again = await open(dev);
    expect(again.look()).toEqual({ accent: 'red' });
    knows = true;
    await halfAnHour(again);
    expect([requests.length, accounts[1].look]).toEqual([1, { accent: 'red' }]);
    // And back to the older one: the answer is 404 until the app has heard of it.
    knows = false;
    again.set({ accent: 'blue' });
    await pass();
    await halfAnHour(again);
    expect([again.look(), requests.length]).toEqual([{ accent: 'blue' }, 2]);
  });

  it('does not take it is asked once for each change', async () => {
    const phone = await open(device());
    refuses = 400;
    phone.set({ accent: 'red' });
    await pass();
    await halfAnHour(phone);
    expect([phone.look(), requests.length]).toEqual([{ accent: 'red' }, 1]);
    refuses = 0;
    phone.set({ accent: 'blue' });
    await pass();
    expect(accounts[1].look).toEqual({ accent: 'blue' });
  });

  it.each([['everything', undefined], ['the last change', { at: 5, look: { accent: 'green', font: 'inter' } }]])('has lost %s gets it again, once', async (_, restored) => {
    const phone = await open(device());
    phone.set({ accent: 'red', black: true });
    await pass();
    accounts = { 1: restored };
    await halfAnHour(phone);
    expect([phone.look(), accounts[1].look, requests.length]).toEqual([{ accent: 'red', black: true }, { accent: 'red', black: true }, 2]);
  });

  it('took a change, and whose answer got lost, is not sent it again', async () => {
    const dev = device();
    const phone = await open(dev);
    refuses = 502;
    phone.set({ accent: 'red' });
    await pass();
    refuses = 0;
    accounts[1] = { at: kept(dev).at, look: { accent: 'red', font: 'inter' } };
    await halfAnHour(phone);
    expect([phone.look(), requests.length]).toEqual([{ accent: 'red', font: 'inter' }, 1]);
  });

  it('is in trouble is asked again after the next sync, not before', async () => {
    const phone = await open(device());
    refuses = 503;
    phone.set({ accent: 'red' });
    await pass(HOUR);
    expect(requests.length).toBe(1);
    refuses = 0;
    phone.synced();
    await pass();
    expect(accounts[1].look).toEqual({ accent: 'red' });
  });
});

describe('storage', () => {
  it.each(['full', 'blocked'])('that is %s: what was chosen lasts until the app is closed, and reaches the account', async (how) => {
    const dev = device({ 'notes.theme': 'light' });
    dev[how] = true;
    const phone = await open(dev);
    phone.set({ accent: 'red', theme: 'dark', textSize: 90 });
    phone.wake();
    phone.heard.pageshow({});
    await pass();
    await halfAnHour(phone);
    expect([phone.look(), accounts[1].look, requests.length]).toEqual([{ accent: 'red', theme: 'dark', textSize: 90 }, { accent: 'red' }, 1]);
  });

  it.each([
    '', '{', 'null', '[]', '7', '"x"', '{"look":null}', '{"look":[1]}', '{"user":1,"at":"x","sent":{},"look":{"accent":{},"tinted":"yes","font":3,"more":[1]}}',
    '{"user":1,"at":1e300,"sent":-1,"look":{"__proto__":{"a":1},"accent":null}}', '{"user":1,"at":1.5,"alone":0}', '{"user":1,"changed":{"accent":1}}', '{"user":1,"changed":[3,null]}',
  ])('with something else in it: %s', async (junk) => {
    const phone = await open(device({ 'notes.appearance': junk, 'notes.theme': 'pink', 'notes.textSize': '1000' }));
    expect(phone.look()).toEqual({});
    await pass();
    expect(requests).toEqual([]);
    phone.set({ accent: 'red' });
    await pass();
    expect(accounts[1]).toEqual({ at: START + 1000, look: { accent: 'red' } });
  });

  it('that another window empties', async () => {
    const dev = device();
    const phone = await open(dev);
    phone.set({ accent: 'red', theme: 'dark' });
    await pass();
    dev.disk.clear();
    phone.heard.storage({ key: null });
    expect(phone.look()).toEqual({});
  });
});
