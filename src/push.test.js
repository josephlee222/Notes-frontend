// Push subscriptions that stay alive, and reminders that alert once: the app's side (push.js) together with the
// service worker's (public/push-sw.js), which share a list of what this device has shown.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const HOUR = 3600e3;
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// ---- a browser with one service worker, one push service and a notification area ----
let shown; // every notification that was asked for, in order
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
      match: async (k) => box.get(url(k)),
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
  pushManager: {
    getSubscription: async () => sub,
    subscribe: async ({ applicationServerKey }) => {
      if (subscribeFails) throw new Error('push service error');
      made++;
      return (sub = subscription(`https://push.test/${made}`, applicationServerKey));
    },
  },
  showNotification: async (title, opts) => void shown.push({ title, ...opts }),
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

const push = await import('./push');
const settled = () => new Promise((r) => setTimeout(r, 5));

beforeEach(() => {
  shown = [];
  sent = [];
  sub = null;
  made = 0;
  subscribeFails = false;
  network = 'up';
  permission = 'granted';
  serverKey = KEY;
  ls.clear();
  boxes.clear();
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
const said = [];
const self = {
  addEventListener: (type, fn) => (worker[type] = fn),
  registration,
  clients: { matchAll: async () => [{ postMessage: (m) => said.push(m) }] },
};
new Function('self', 'caches', readFileSync(new URL('../public/push-sw.js', import.meta.url), 'utf8'))(self, caches);
const fire = async (type, data) => {
  let work;
  worker[type]({ data: data && { json: () => data, text: () => '' }, waitUntil: (p) => (work = p) });
  await work;
};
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
  await onSignOut();
  expect(sub).toBeNull();
  expect(push.pushEndpoint()).toBeNull();
});
