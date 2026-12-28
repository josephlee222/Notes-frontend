// Push subscriptions that stay alive, and reminders that alert once: the app's side (push.js) together with the
// service worker's (public/push-sw.js), which share a list of what this device has shown.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const HOUR = 3600e3;
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// ---- a browser with one service worker, one push service and a notification area ----
let shown; // every notification that was asked for, in order
let screen; // those that are there now
let sub; // this device's push subscription
let made; // how many were made
let subscribeFails;
let network;
let permission;
const boxes = new Map(); // cache name -> Map(url -> response)
const url = (k) => new URL(k.url || k, 'https://notes.test').href;
const caches = {
  open: async (name) => {
    if (!boxes.has(name)) boxes.set(name, new Map());
    const box = boxes.get(name);
    return {
      match: async (k) => ((r) => r?.clone?.() ?? r)(box.get(url(k))),
      put: async (k, v) => void box.set(url(k), v),
      keys: async () => [...box.keys()].map((u) => ({ url: u })),
      delete: async (k) => box.delete(url(k)),
    };
  },
};
const subscription = (endpoint, key) => ({
  endpoint,
  options: { applicationServerKey: key?.buffer },
  toJSON: () => ({ endpoint }),
  unsubscribe: async () => void (sub = null),
});
const registration = {
  active: {},
  pushManager: {
    getSubscription: async () => sub,
    subscribe: async ({ applicationServerKey }) => {
      if (subscribeFails) throw new Error('push service error');
      made++;
      return (sub = subscription(`https://push.test/${made}`, applicationServerKey));
    },
  },
  showNotification: async (title, opts) => void (shown.push({ title, ...opts }), (screen = screen.filter((n) => n.tag !== opts.tag).concat({ title, ...opts }))),
  getNotifications: async ({ tag } = {}) => screen.filter((n) => !tag || n.tag === tag).map((n) => ({ ...n, close: () => (screen = screen.filter((x) => x.tag !== n.tag)) })),
};
const ls = new Map();
const swListeners = {};
const docListeners = {};
vi.stubGlobal('localStorage', { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) });
vi.stubGlobal('window', { PushManager: 1, Notification: 1 });
vi.stubGlobal('Notification', { get permission() { return permission; }, requestPermission: async () => permission });
vi.stubGlobal('caches', caches);
vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: (type, fn) => (docListeners[type] = fn), removeEventListener: (type) => delete docListeners[type] });
vi.stubGlobal('navigator', {
  onLine: true,
  serviceWorker: {
    ready: Promise.resolve(registration),
    getRegistration: async () => registration,
    addEventListener: (type, fn) => (swListeners[type] = fn),
    removeEventListener: (type) => delete swListeners[type],
  },
});

const KEY = new Uint8Array(65).fill(7);
const NEW_KEY = new Uint8Array(65).fill(9);
let serverKey;
let sent; // endpoints the app registered with the API
let onSignOut;
class ApiError extends Error {}
vi.mock('./api', () => ({
  ApiError,
  Api: {
    vapidKey: async () => ({ key: serverKey && b64(serverKey) }),
    pushSubscribe: async ({ endpoint }) => {
      if (network === 'down') throw new ApiError('Network unavailable');
      sent.push(endpoint);
    },
    pushUnsubscribe: async () => {},
  },
}));
vi.mock('./session', () => ({ onSignOut: (_, fn) => (onSignOut = fn) }));
vi.mock('./notes', () => ({ addLabel: (l, x) => [...l, x], dedupeLabels: (l) => l, fitTitle: (title) => [title, ''], aboveText: (_, content) => content }));
vi.mock('./lock', () => ({}));
const notes = new Map(); // the notes on this device
let syncing;
let sync; // what the app knows of its last sync
let hearing; // who wants to know when that changes
let told; // how often the lists were told that notes changed
vi.mock('./db', () => ({ getNote: async (id) => notes.get(id), changeNotes: async (ids, fn) => ids.forEach((id) => ((next) => next && notes.set(id, next))(fn(notes.get(id)))) }));
vi.mock('./sync', () => ({
  emitNotesChanged: () => told++,
  getSyncState: () => ({ status: syncing ? 'syncing' : 'synced' }),
  subscribeSync: (fn) => (hearing.add(fn), fn(sync), () => hearing.delete(fn)),
}));

const push = await import('./push');
const settled = () => new Promise((r) => setTimeout(r, 5));

beforeEach(() => {
  shown = [];
  screen = [];
  sent = [];
  sub = null;
  made = 0;
  subscribeFails = false;
  network = 'up';
  permission = 'granted';
  serverKey = KEY;
  ls.clear();
  boxes.clear();
  notes.clear();
  syncing = false;
  sync = { status: 'offline' };
  hearing = new Set();
  told = 0;
  windows = [];
  opened = [];
  requests = [];
  server = 200;
});

describe('keeping the subscription', () => {
  it('makes a new one when the browser dropped it', async () => {
    await push.refreshPush(1);
    expect(sent).toEqual([]); // never turned on here
    expect(await push.ensurePush()).toBe('subscribed');
    await push.refreshPush(1);
    expect(sent).toEqual(['https://push.test/1']); // sent once, not at every start
    sub = null; // the browser drops it
    await push.refreshPush(1);
    expect(sent).toEqual(['https://push.test/1', 'https://push.test/2']);
    expect(push.pushEndpoint()).toBe('https://push.test/2');
  });

  it('registers the one the browser put in its place', async () => {
    await push.refreshPush(1);
    await push.ensurePush();
    sub = subscription('https://push.test/replaced', KEY);
    await push.refreshPush(1);
    expect(sent.at(-1)).toBe('https://push.test/replaced');
  });

  it("replaces one made with an older key of the server's", async () => {
    await push.refreshPush(1);
    await push.ensurePush();
    serverKey = NEW_KEY;
    const reg = JSON.parse(ls.get('notes.pushRegistered'));
    ls.set('notes.pushRegistered', JSON.stringify({ ...reg, at: Date.now() - 25 * HOUR }));
    await push.refreshPush(1);
    expect(new Uint8Array(sub.options.applicationServerKey)).toEqual(NEW_KEY);
    expect(sent).toEqual(['https://push.test/1', 'https://push.test/2']);
  });

  it('stays off when it was turned off, blocked, or belongs to another account', async () => {
    await push.refreshPush(1);
    await push.ensurePush();
    await push.disablePush();
    await push.refreshPush(1);
    expect(sub).toBeNull();
    await push.ensurePush();
    sub = null;
    await push.refreshPush(2);
    expect(sub).toBeNull();
    permission = 'denied';
    expect(await push.refreshPush(1)).toBeNull();
    expect(sub).toBeNull();
  });

  it('is sent again after signing in, because the server may have dropped it', async () => {
    await push.refreshPush(1);
    push.registerAgain();
    expect(ls.has('notes.pushRegistered')).toBe(false); // nothing to register
    await push.ensurePush();
    push.registerAgain();
    await push.refreshPush(1);
    expect(sent).toEqual(['https://push.test/1', 'https://push.test/1']);
  });

  it("says once that it can't be renewed, and not when only the network is down", async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const lost = vi.fn();
    await push.refreshPush(1);
    await push.ensurePush();
    sub = null;
    network = 'down';
    const stop = push.keepPush(1, lost);
    await settled();
    expect(lost).not.toHaveBeenCalled();
    sub = null;
    network = 'up';
    subscribeFails = true;
    docListeners.visibilitychange();
    await settled();
    docListeners.visibilitychange();
    await settled();
    expect(lost).toHaveBeenCalledTimes(1);
    subscribeFails = false; // the push service is back
    swListeners.message({ data: { type: 'push-changed' } });
    await settled();
    expect(sub).not.toBeNull();
    stop();
    expect(swListeners.message).toBeUndefined();

    permission = 'default'; // the browser took the permission back
    sub = null;
    document.visibilityState = 'hidden'; // nobody would see it now: it waits until the app comes to the front
    expect(await push.refreshPush(1)).toBeNull();
    document.visibilityState = 'visible';
    expect(await push.refreshPush(1)).toBe('lost');
    expect(await push.refreshPush(1)).toBeNull();
  });
});

// ---- the service worker's side ----
const worker = {};
let windows; // the app's open windows, each a function that gets a message and gives its answer, if it has one
let opened; // the pages that were opened, in a new window or an open one
let requests; // what the API was asked
let server; // the status it answers with, 0: no connection
const said = [];
const self = {
  addEventListener: (type, fn) => (worker[type] = fn),
  registration,
  get Notification() {
    return Notification;
  },
  clients: {
    matchAll: async () =>
      windows.map((answer) => ({
        visibilityState: answer.visibilityState,
        postMessage: (m, [port] = []) => {
          said.push(m);
          const what = answer(m);
          if (what !== undefined) port?.postMessage(what);
        },
        focus: async () => {},
        navigate: async (to) => void opened.push(`sent to ${to}`),
      })),
    openWindow: async (to) => void opened.push(to),
  },
};
const fetch = async (address, { body, ...init }) => {
  requests.push([init.method, address, JSON.parse(body)]);
  if (!server) throw new TypeError('Failed to fetch');
  return { status: server };
};
new Function('self', 'caches', 'fetch', readFileSync(new URL('../public/push-sw.js', import.meta.url), 'utf8'))(self, caches, fetch);
const run = async (type, event) => {
  let work;
  worker[type]({ ...event, waitUntil: (p) => (work = p) });
  await work;
};
const fire = (type, data) => run(type, { data: data && { json: () => data, text: () => '' } });
let n = 0;
const reminder = (ago, extra) => ({ id: `note-${++n}`, title: 'Pill', content: 'take it', reminder_at: new Date(Date.now() - ago).toISOString(), ...extra });
const pushOf = (note) => ({ title: note.title, body: 'take it', note_id: note.id, at: note.reminder_at.replace(/\.\d+Z$/, (ms) => `${ms.slice(0, 4)}000Z`), tag: `reminder-${note.id}`, url: `/note/${note.id}` });

describe('a reminder alerts once', () => {
  it('when the app shows it and the push follows', async () => {
    const note = reminder(5000);
    await push.checkLocalReminders([note]);
    await push.checkLocalReminders([note]);
    await fire('push', pushOf(note));
    expect(shown.map((s) => [s.title, !!s.silent])).toEqual([['Pill', false], ['Pill', true]]);
    expect(shown[1].renotify).toBeFalsy();
    expect(shown[1].timestamp).toBe(Date.parse(note.reminder_at));
  });

  it('when the push comes first, or twice', async () => {
    const note = reminder(5000);
    await fire('push', pushOf(note));
    await push.checkLocalReminders([note]);
    await fire('push', pushOf(note));
    expect(shown.map((s) => !!s.silent)).toEqual([false, true]);
  });

  it('and the next one of the same note alerts again', async () => {
    const note = reminder(20 * 60e3);
    await fire('push', pushOf(note));
    await fire('push', pushOf({ ...note, reminder_at: new Date().toISOString() }));
    expect(shown.map((s) => [!!s.silent, s.renotify])).toEqual([[false, true], [false, true]]);
    await fire('push', { title: 'Test notification', body: 'x', tag: 'test' });
    expect(shown.at(-1)).toMatchObject({ title: 'Test notification', renotify: true });
  });

  it('is shown here when the server sent it a moment ago but no push came, not hours later', async () => {
    await push.checkLocalReminders([reminder(60e3, { reminder_sent: true }), reminder(HOUR, { reminder_sent: true, title: 'Old' })]);
    expect(shown.map((s) => s.title)).toEqual(['Pill']);
  });

  it('with several tabs that look at the same moment', async () => {
    let held = false; // like the browser's, which all tabs share
    navigator.locks = {
      request: async (name, opts, fn) => {
        if (held) return fn(null);
        held = true;
        return fn({ name }).finally(() => (held = false));
      },
    };
    vi.resetModules();
    const otherTab = await import('./push');
    const note = reminder(5000);
    await Promise.all([push.checkLocalReminders([note]), otherTab.checkLocalReminders([note])]);
    await otherTab.checkLocalReminders([note]);
    delete navigator.locks;
    expect(shown.length).toBe(1);
  });

  it('keeps the list short', async () => {
    for (let i = 0; i < 230; i++) await push.checkLocalReminders([reminder(1000 + i)]);
    expect(boxes.get('reminders').size).toBe(200);
  });
});

describe('a reminder that repeats', () => {
  const DAY = 24 * HOUR;
  const MINUTE = 60e3;
  const iso = (ms) => new Date(ms).toISOString();
  const NOW = Date.parse('2026-12-28T09:00:20Z');
  const P = NOW - 20e3;
  const rule = (days = 1) => `FREQ=DAILY;${days > 1 ? `INTERVAL=${days};` : ''}DTSTART=20261201T090000;TZID=UTC`;
  const put = (at, extra) => {
    const note = { ...reminder(0), reminder_at: iso(at), reminder_repeat: rule(), reminder_sent: false, updated_at: iso(P - DAY), dirty: false, ...extra };
    notes.set(note.id, note);
    return note;
  };
  const look = (tab = push) => tab.checkLocalReminders([...notes.values()]);
  const at = ({ id }) => Date.parse(notes.get(id).reminder_at);
  const rang = () => shown.filter((s) => !s.silent).map((s) => s.timestamp);
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: NOW }));
  afterEach(() => vi.useRealTimers());

  it('rings once and goes on, which is nothing to send', async () => {
    const note = put(P);
    await look();
    expect(rang()).toEqual([P]);
    expect(shown[0].data).toMatchObject({ url: `/note/${note.id}?rang=${P}`, note: note.id, at: P });
    expect(notes.get(note.id)).toEqual({ ...note, reminder_at: iso(P + DAY) });
    expect(told).toBe(1);
    await look();
    await fire('push', { ...pushOf(note), url: `/note/${note.id}?rang=${P}` });
    expect(rang()).toEqual([P]);
    vi.setSystemTime(P + DAY + 5e3);
    await look();
    expect([rang(), at(note)]).toEqual([[P, P + DAY], P + 2 * DAY]);
  });

  it('goes on without a second alert when the push came first', async () => {
    const note = put(P);
    await fire('push', pushOf(note));
    await look();
    expect([rang().length, at(note)]).toEqual([1, P + DAY]);
  });

  it('goes on without a sound when it is late, was in Trash, or nothing may be shown here', async () => {
    const late = put(P - 7 * HOUR, { reminder_repeat: rule().replace('T09', 'T02') });
    const binned = put(P, { deleted: true });
    await look();
    permission = 'denied';
    const quiet = put(P);
    await look();
    expect(shown).toEqual([]);
    expect([at(late), at(binned), at(quiet)]).toEqual([P + 17 * HOUR, P + DAY, P + DAY]);
  });

  it('out of a backup goes on without a sound: it rang where it was written', async () => {
    const note = put(P - 20 * DAY, { reminder_sent: true, dirty: true, base_settings: { reminder_at: iso(P - 20 * DAY), reminder_repeat: rule() } });
    await look();
    expect([rang(), at(note), notes.get(note.id).reminder_sent]).toEqual([[], P + DAY, false]);
  });

  it('that this device has not looked at for days rings for today', async () => {
    const note = put(P - 5 * DAY);
    await look();
    expect([rang(), at(note)]).toEqual([[P], P + DAY]);
  });

  it('and by then was removed, moved, snoozed or put in Trash elsewhere waits for the server, and stays silent', async () => {
    const server = (status, lastSync) => {
      sync = { status, lastSync: iso(lastSync) };
      hearing.forEach((fn) => fn(sync));
    };
    server('synced', P - DAY); // (the app was open all the time, but asleep)
    const old = () => put(P - 5 * DAY);
    const [stays, removed, moved, snoozed, binned, gone] = [old(), old(), old(), old(), old(), old()];
    const looking = look();
    await settled();
    server('syncing', P - DAY);
    await settled();
    expect(shown).toEqual([]);
    notes.set(stays.id, { ...stays, reminder_at: iso(P + DAY) });
    notes.set(removed.id, { ...removed, reminder_at: null, reminder_repeat: null });
    notes.set(moved.id, { ...moved, reminder_at: iso(P + 5 * HOUR), reminder_repeat: rule().replace('T09', 'T14') });
    notes.set(snoozed.id, { ...snoozed, reminder_at: iso(P + 90 * MINUTE) });
    notes.set(binned.id, { ...binned, reminder_at: iso(P + DAY), deleted: true });
    notes.delete(gone.id);
    server('synced', Date.now());
    await looking;
    expect(shown.map((s) => [s.tag, s.timestamp])).toEqual([[`reminder-${stays.id}`, P]]);
    expect([at(stays), notes.get(removed.id).reminder_at, at(moved), at(snoozed), at(binned)]).toEqual([P + DAY, null, P + 5 * HOUR, P + 90 * MINUTE, P + DAY]);
    expect(hearing.size).toBe(0);
  });

  it('rings all the same when the server does not answer', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout'], now: NOW });
    sync = { status: 'syncing' };
    put(P - 5 * DAY);
    const looking = look();
    await vi.advanceTimersByTimeAsync(15e3);
    expect(shown).toEqual([]);
    await vi.advanceTimersByTimeAsync(6e3);
    await looking;
    expect(rang()).toEqual([P]);
  });

  it('rings for the time it was snoozed to, and then goes back to its rule', async () => {
    const note = put(P + HOUR);
    await look();
    expect(shown).toEqual([]);
    vi.setSystemTime(P + HOUR + 9e3);
    await look();
    expect([rang(), at(note)]).toEqual([[P + HOUR], P + DAY]);
  });

  it('still rings when the server went on before this device looked', async () => {
    vi.setSystemTime(P - 15e3);
    const [near, snoozed, moved, other] = [put(P), put(P - 5e3), put(P), put(P)];
    await look();
    expect(shown).toEqual([]);
    notes.set(near.id, { ...near, reminder_at: iso(P + DAY) });
    notes.set(snoozed.id, { ...snoozed, reminder_at: iso(P + DAY) });
    notes.set(moved.id, { ...moved, reminder_at: iso(P + HOUR) }); // snoozed on another device
    notes.set(other.id, { ...other, reminder_at: iso(P + DAY), reminder_repeat: rule(2) });
    await look(); // this device's clock is slow: not yet
    expect(rang()).toEqual([]);
    vi.setSystemTime(NOW);
    await look();
    await look();
    expect(shown.map((s) => [s.tag, s.timestamp])).toEqual([[`reminder-${near.id}`, P], [`reminder-${snoozed.id}`, P - 5e3]]);
    expect(at(near)).toBe(P + DAY);
  });

  it('but not when that was longer ago', async () => {
    vi.setSystemTime(P - 15e3);
    const note = put(P);
    await look();
    notes.set(note.id, { ...note, reminder_at: iso(P + DAY) });
    vi.setSystemTime(P + 4 * MINUTE);
    await look();
    expect(shown).toEqual([]);
  });

  it('goes on in what the server is known to have too, so that something else unsent stays all there is to send', async () => {
    const pinned = put(P, { dirty: true, pinned: true, base_settings: { pinned: false, reminder_at: iso(P).replace('.000', ''), reminder_repeat: rule() } });
    const snoozed = put(P, { dirty: true, base_settings: { pinned: false, reminder_at: iso(P + 5 * HOUR), reminder_repeat: rule() } });
    await look();
    const base = (n) => notes.get(n.id).base_settings.reminder_at;
    expect([at(pinned), base(pinned)]).toEqual([P + DAY, iso(P + DAY)]);
    expect([at(snoozed), base(snoozed)]).toEqual([P + DAY, iso(P + 5 * HOUR)]);
    expect(notes.get(pinned.id)).toMatchObject({ dirty: true, updated_at: pinned.updated_at });
  });

  it('waits with unsent changes while they are on their way', async () => {
    const [dirty, clean] = [put(P, { dirty: true }), put(P)];
    syncing = true;
    await look();
    expect([rang().length, at(dirty), at(clean)]).toEqual([2, P, P + DAY]);
    syncing = false;
    await look();
    expect([rang().length, at(dirty)]).toEqual([2, P + DAY]);
  });

  it('set here and not sent yet, where nothing may be shown, is left for the server to ring on the other devices', async () => {
    permission = 'default';
    const note = put(P, { dirty: true, base_settings: { reminder_at: null, reminder_repeat: null } });
    await look();
    expect(at(note)).toBe(P);
  });

  it('nor does it go on without a sound here, when the app was closed for hours: the server may still ring', async () => {
    const [unsent, sent] = [put(P - 7 * HOUR, { dirty: true, base_settings: { reminder_at: null, reminder_repeat: null } }), put(P - 7 * HOUR)];
    for (const n of [unsent, sent]) n.reminder_repeat = rule().replace('T09', 'T02');
    await look();
    expect([shown, at(unsent), at(sent)]).toEqual([[], P - 7 * HOUR, P + 17 * HOUR]);
  });

  it('by a rule this browser does not know rings on the server only', async () => {
    const note = put(P, { reminder_repeat: 'FREQ=DAILY;DTSTART=20261201T090000;TZID=Mars/Base' });
    await look();
    expect([shown, at(note), told]).toEqual([[], P, 0]);
  });

  it('with several tabs that look at the same moment', async () => {
    let held = false;
    navigator.locks = { request: async (name, opts, fn) => (held ? fn(null) : ((held = true), fn({ name }).finally(() => (held = false)))) };
    vi.resetModules();
    const otherTab = await import('./push');
    const note = put(P);
    await Promise.all([look(), look(otherTab)]);
    await look(otherTab);
    await look();
    delete navigator.locks;
    expect([rang(), at(note), told]).toEqual([[P], P + DAY, 1]);
  });
});

describe('the buttons of a reminder', () => {
  const at = Date.parse('2026-12-28T09:00:00Z');
  const url = `/note/n1?rang=${at}`;
  const message = { title: 'Pill', body: 'take it', note_id: 'n1', at: '2026-12-28T09:00:00.000000Z', tag: 'reminder-n1', url, act: 'token' };
  const click = async (action, data = message) => {
    await fire('push', data);
    const notification = { ...shown.pop(), close: vi.fn() };
    await run('notificationclick', { notification, action });
    expect(notification.close).toHaveBeenCalled();
  };
  const asked = () => said.map((m) => m.type);
  const app = (done) => ({ type }) => (type === 'open' ? 'ok' : type === 'reminder' ? done : undefined);
  beforeEach(() => {
    said.length = 0;
  });

  it('are in the language of the app, on pushes and on what the app shows', async () => {
    const words = { 'Snooze 1 hour': '1時間後', Done: '完了' };
    await (await caches.open('settings')).put('/__language', { json: async () => ({ lang: 'ja', words }) });
    await fire('push', message);
    expect(shown[0]).toMatchObject({ actions: [{ action: 'snooze', title: '1時間後' }, { action: 'done', title: '完了' }], data: { note: 'n1', at, url, act: 'token' } });
    await fire('push', { title: 'Test notification', body: 'x', tag: 'test' });
    expect(shown[1].actions).toEqual([]);
    const note = reminder(5000);
    await push.checkLocalReminders([note]);
    expect(shown[2].actions).toEqual([{ action: 'snooze', title: 'Snooze 1 hour' }, { action: 'done', title: 'Done' }]);
    expect(shown[2].data).toEqual({ url: `/note/${note.id}?rang=${Date.parse(note.reminder_at)}`, note: note.id, at: Date.parse(note.reminder_at), repeats: false });
  });

  it('are left out where there is no service worker to press them', async () => {
    const made = [];
    vi.stubGlobal('Notification', class { static permission = 'granted'; constructor(title, opts) { made.push({ title, ...opts }); } });
    registration.active = null;
    await push.checkLocalReminders([reminder(5000)]);
    registration.active = {};
    vi.stubGlobal('Notification', { get permission() { return permission; }, requestPermission: async () => permission });
    expect(made).toMatchObject([{ title: 'Pill' }]);
    expect(made[0].actions).toBeUndefined();
  });

  it('ask the server, where the app says it is, and tell the open windows', async () => {
    await (await caches.open('settings')).put('/__language', { json: async () => ({ api: 'https://api.test' }) });
    windows = [app(true), app(true)];
    await click('snooze');
    await click('done');
    expect(requests).toEqual(['snooze', 'done'].map((action) => ['POST', 'https://api.test/api/reminders/act', { token: 'token', action, minutes: 60 }]));
    expect(asked()).toEqual(Array(4).fill('reminder-changed'));
    expect([shown, opened]).toEqual([[], []]);
  });

  it.each([0, 502, 429])('let an open window do it when the server can not (%s)', async (status) => {
    server = status;
    windows = [app(false), app(true)];
    await click('snooze');
    expect(said).toEqual(Array(2).fill({ type: 'reminder', action: 'snooze', note: 'n1', at, by: expect.any(Number) }));
    expect([shown, opened]).toEqual([[], []]);
  });

  it('come back without a sound when nobody can, as often as it takes', async () => {
    server = 0;
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    windows = [() => {}]; // asleep
    const clicked = click('done');
    await vi.waitFor(() => expect(said.length).toBe(1), { interval: 1 });
    vi.advanceTimersByTime(1500);
    await clicked;
    vi.useRealTimers();
    windows = [];
    const again = shown[0];
    expect(again).toMatchObject({ title: 'Pill', body: 'No connection. Try again in a moment.\ntake it', tag: 'reminder-n1', silent: true, actions: [{ action: 'snooze' }, { action: 'done' }], data: { act: 'token', url } });
    expect(again.renotify).toBeFalsy();
    await run('notificationclick', { notification: { ...again, close: () => {} }, action: 'snooze' });
    expect(shown[1].body).toBe(again.body); // (it says so once)
    server = 200;
    await run('notificationclick', { notification: { ...shown[1], close: () => {} }, action: 'snooze' });
    expect([shown.length, opened]).toEqual([2, []]);
  });

  it('open the note when the reminder was moved since: Snooze, Done has nothing left to do', async () => {
    server = 409;
    await click('done');
    expect(opened).toEqual([]);
    await click('snooze');
    expect(opened).toEqual([url]);
    windows = [app(true)];
    await click('snooze');
    expect(asked()).toEqual(['reminder-changed', 'open']);
    expect([shown, opened]).toEqual([[], [url]]);
  });

  it('go through the app when the server refuses the token, or open the note', async () => {
    server = 401;
    await click('done');
    expect(opened).toEqual([]);
    await click('snooze');
    expect(opened).toEqual([url]);
    windows = [app(true)];
    await click('done');
    windows = [app(false)]; // moved there
    await click('snooze');
    expect(asked()).toEqual(['reminder', 'reminder', 'open']);
    expect(shown).toEqual([]);
  });

  it('without a token need the app: an open window, or the note', async () => {
    const own = { ...message, act: undefined };
    windows = [app(true)];
    await click('done', own);
    windows = [];
    await click('done', own);
    expect([requests, opened, shown]).toEqual([[], [url], []]);
    await click('done', { ...own, repeats: true }); // its next time is set already
    expect(opened).toEqual([url]);
    windows = [app()];
    said.length = 0;
    await click('done', { ...message, repeats: true });
    expect([requests, opened, said]).toEqual([[], [url], [{ type: 'reminder', action: 'done', note: 'n1', at }]]); // the note may be open there
  });

  describe('and a push that comes after them', () => {
    const own = { ...message, act: undefined };
    const later = async () => {
      await fire('push', message);
      return screen.length;
    };
    it.each([
      ['done, on the server', () => click('done')],
      ['done with one that repeats', () => click('done', { ...own, repeats: true })],
      ['snoozed by an open window', () => ((windows = [app(true)]), click('snooze', own))],
      ['dealt with in the app', () => push.dealtWith('n1', at)],
    ])('leaves at once: %s', async (_, deal) => {
      await deal();
      expect(await later()).toBe(0);
      expect(shown.at(-1)).toMatchObject({ title: 'Pill', silent: true }); // (browsers insist that it shows something)
      expect(await push.firstTime({ id: 'n1' }, at)).toBe(false);
    });
    it('shows nothing where that is allowed, while the app is in view', async () => {
      vi.stubGlobal('Notification', { permission: 'granted', maxActions: 2 });
      await click('done');
      shown = [];
      windows = [Object.assign(app(), { visibilityState: 'hidden' })];
      await later();
      expect(shown.length).toBe(1);
      windows = [Object.assign(app(), { visibilityState: 'visible' })];
      await later();
      expect(shown.length).toBe(1);
      vi.stubGlobal('Notification', { get permission() { return permission; }, requestPermission: async () => permission });
    });
    it('stays when the person has not answered yet, or could not', async () => {
      const note = { ...reminder(0), id: 'n1', reminder_at: message.at };
      vi.useFakeTimers({ toFake: ['Date'], now: at + 5000 });
      await push.checkLocalReminders([note]);
      vi.useRealTimers();
      expect(await later()).toBe(1);
      server = 0;
      await click('done');
      expect(await later()).toBe(1);
      expect(screen[0].data.act).toBe('token');
    });
  });

  it('are not needed to open the note', async () => {
    await click('');
    windows = [app()];
    await click('');
    expect([opened, said, requests]).toEqual([[url], [{ type: 'open', url }], []]);
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    windows = [() => {}]; // an older version of the app
    const clicked = click('');
    await vi.waitFor(() => expect(said.length).toBe(2), { interval: 1 });
    vi.advanceTimersByTime(1500);
    await clicked;
    vi.useRealTimers();
    expect(opened).toEqual([url, `sent to ${url}`]);
  });
});

describe('what it says', () => {
  const body = async (content, extra) => {
    shown = [];
    await push.checkLocalReminders([reminder(1000, { content, ...extra })]);
    return shown[0];
  };
  it('has no Markdown signs and skips a first line that repeats the title', async () => {
    expect((await body('![photo](https://h/uploads/0f.png)\nBuy milk')).body).toBe('Buy milk');
    expect((await body('- [ ] **Call** the [bank](https://x)')).body).toBe('Call the bank');
    expect((await body('# Pill\n\n1. with _water_')).body).toBe('1. with water');
    expect((await body('')).body).toBe('Reminder');
  });
  it('tells nothing about a locked note', async () => {
    expect(await body('secret', { locked: true, title: 'Secret' })).toMatchObject({ title: 'Locked note', body: 'Reminder' });
  });
});

it('the worker tells an open app that the subscription changed', async () => {
  windows = [() => {}];
  said.length = 0;
  await fire('pushsubscriptionchange');
  expect(said).toEqual([{ type: 'push-changed' }]);
});

it("an old reminder in a backup doesn't ring on the device that imports it", async () => {
  const { fromMarkdown } = await import('./backup/noteFile');
  const file = (at) => ({ id: 'imported', ...fromMarkdown(`---\ntitle: "x"\nreminder_at: "${at}"\n---\ntext`).note });
  await push.checkLocalReminders([file(new Date(Date.now() - HOUR).toISOString())]);
  expect(shown).toEqual([]);
  expect(file('2090-01-01T08:00:00Z').reminder_sent).toBe(false);
});

it('signing out turns it off', async () => {
  await push.refreshPush(1);
  await push.ensurePush();
  await fire('push', pushOf(reminder(0)));
  expect(screen.length).toBe(1);
  await onSignOut();
  expect(screen).toEqual([]); // nobody else reads it, or presses its buttons
  expect(sub).toBeNull();
  expect(push.pushEndpoint()).toBeNull();
});
