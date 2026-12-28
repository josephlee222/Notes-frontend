import { Api, ApiError } from './api';
import { onSignOut } from './session';
import { previewLines } from './preview';
import { t } from './i18n';

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function pushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function pushState() {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  // Firefox with its push service turned off (or unreachable) rejects here: treat it as no push.
  let sub = null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    sub = await reg?.pushManager.getSubscription();
  } catch {
    return 'off';
  }
  return sub && Notification.permission === 'granted' ? 'subscribed' : 'off';
}

// Ask for permission if needed, subscribe, and register the subscription with the API.
export async function ensurePush() {
  if (!pushSupported()) return 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  try {
    await subscribe(await navigator.serviceWorker.ready);
    return 'subscribed';
  } catch (e) {
    console.warn('push subscribe failed', e);
    return 'error';
  }
}

const sameKey = (key, bytes) => !key || String(new Uint8Array(key)) === String(bytes);

// Subscribe with the server's key and register the subscription with the API. One made with an older key of the
// server's gets nothing any more, so it is replaced.
async function subscribe(reg) {
  const { key } = await Api.vapidKey();
  if (!key) throw new ApiError('', 503); // push isn't set up on the server
  const bytes = urlBase64ToUint8Array(key);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options?.applicationServerKey, bytes)) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  await Api.pushSubscribe(sub.toJSON());
  remember(sub.endpoint);
}

export async function disablePush() {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription().catch(() => null);
  if (sub) {
    await Api.pushUnsubscribe(sub.endpoint).catch(() => {});
    await sub.unsubscribe();
  }
  localStorage.removeItem('notes.pushEndpoint');
  localStorage.removeItem(REG_KEY);
}

// The subscription last sent to the server, for which account and when. Kept until notifications are turned off
// here or the account signs out, so it also says that this device should have a subscription.
const REG_KEY = 'notes.pushRegistered';
const DAY = 24 * 3600e3;
let currentUser = null;
function remember(endpoint) {
  localStorage.setItem('notes.pushEndpoint', endpoint);
  localStorage.setItem(REG_KEY, JSON.stringify({ endpoint, user: currentUser, at: Date.now() }));
}
function registered() {
  try {
    return JSON.parse(localStorage.getItem(REG_KEY));
  } catch {
    return null;
  }
}
const change = (patch) => localStorage.setItem(REG_KEY, JSON.stringify({ ...registered(), ...patch }));

/** This device's subscription (null: none), for the server to keep when it signs the other devices out. */
export const pushEndpoint = () => localStorage.getItem('notes.pushEndpoint') || null;

/** After signing in: the server forgets a device that was signed out from elsewhere, so register it again. */
export function registerAgain() {
  if (registered()) change({ at: 0 });
}

// Make sure the server has this device's subscription. Sends it only when that's needed: a new or changed
// subscription, a different account on this device, or once a day so the server's copy stays fresh. A browser may
// also drop a subscription by itself: then a new one is made, without asking. Resolves to 'lost', once, when that
// isn't possible.
let inFlight = null;
export function refreshPush(userId) {
  currentUser = userId ?? currentUser;
  inFlight ||= renew().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function renew() {
  if (!pushSupported() || Notification.permission === 'denied') return null;
  const last = registered();
  const had = last?.user === currentUser;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return null;
  const sub = await reg.pushManager.getSubscription().catch(() => null);
  if (!sub && !had) return null; // never turned on here
  if (sub && had && last.endpoint === sub.endpoint && Date.now() - last.at < DAY) return null;
  try {
    // Browsers take the permission back from sites that weren't opened for a while. Only a click may ask again.
    if (Notification.permission !== 'granted') throw new Error('permission was reset');
    await subscribe(reg);
    return null;
  } catch (e) {
    // The server or the network: tried again the next time the app opens or comes to the front.
    if (e instanceof ApiError || !navigator.onLine || !had || last.told) return null;
    if (document.visibilityState !== 'visible') return null; // nobody would see the message
    console.warn('push subscribe failed', e);
    change({ told: true });
    return 'lost';
  }
}

/** Keeps the subscription alive while the app runs: now, when the app comes to the front, and when the browser says
    it changed (public/push-sw.js). onLost() is called when reminders can't arrive any more. Returns a stop function. */
export function keepPush(userId, onLost) {
  const check = () => refreshPush(userId).then((r) => r === 'lost' && onLost()).catch(() => {});
  const onVisible = () => document.visibilityState === 'visible' && check();
  const onWorker = (e) => e.data?.type === 'push-changed' && check();
  check();
  document.addEventListener('visibilitychange', onVisible);
  navigator.serviceWorker?.addEventListener('message', onWorker);
  return () => {
    document.removeEventListener('visibilitychange', onVisible);
    navigator.serviceWorker?.removeEventListener('message', onWorker);
  };
}

// Which reminders this device has shown, one entry per note and time ('done': dealt with too), in a cache because the service worker
// (public/push-sw.js) can't read localStorage: a reminder alerts once, whether the server's push or the app comes first.
const seen = new Set(); // where a private window refuses the cache
const shownKey = (id, at) => `/__shown/${id}@${at}`;
export async function firstTime(note, at) {
  const key = shownKey(note.id, at);
  if (seen.has(key)) return false;
  seen.add(key);
  try {
    const cache = await caches.open('reminders');
    if (await cache.match(key)) return false;
    await cache.put(key, new Response(''));
    const old = (await cache.keys()).slice(0, -200);
    await Promise.all(old.map((k) => cache.delete(k)));
  } catch {
    /* then only this window knows */
  }
  return true;
}
/** It was snoozed or finished here: this device needn't ring for it any more, and a push of it that is still on its way
 *  leaves the screen at once. */
export async function dealtWith(id, at) {
  seen.add(shownKey(id, at));
  try {
    await (await caches.open('reminders')).put(shownKey(id, at), new Response('done'));
  } catch {
    /* (as above) */
  }
}

// The first line that says something the title doesn't, without Markdown signs (like first_words in the API's app/push.py).
function firstWords(note) {
  const line = previewLines(note.content, 5).find((l) => l.text && l.text !== note.title);
  if (!line) return t('Reminder');
  const text = /\d/.test(line.marker || '') ? `${line.marker} ${line.text}` : line.text;
  return text.length > 140 ? `${text.slice(0, 140)}…` : text;
}

// While the app is open (also offline), it shows due reminders itself. One the server has sent gets here as a push,
// so it is only shown when it fell due just now: this device may have no push, or the push may be stuck.
const JUST_NOW = 3 * 60e3;
const TOO_LATE = 6 * 3600e3;
const timeOf = (n) => Date.parse(n.reminder_at) || 0;

// Those that repeat, by note id, as they were the last time: the server may go on to the next time before this device rang,
// also a moment before the time itself where the clock is slow.
let looked = new Map();
const wentOn = (was, n, now) =>
  was && !was.deleted && was.reminder_repeat === n.reminder_repeat && timeOf(was) < timeOf(n) && Math.abs(now - timeOf(was)) < JUST_NOW;

/** Rings what is due among all notes of this device, and lets the reminders that repeat go on to their next time (also in
 *  Trash, without a sound, and where notifications aren't allowed). */
export async function checkLocalReminders(notes) {
  const now = Date.now();
  const can = pushSupported() && Notification.permission === 'granted';
  const set = notes.filter((n) => n.reminder_at);
  const ring = can
    ? async (n, at) => {
        if (n.deleted || now - at >= TOO_LATE) return false;
        if (await firstTime(n, at)) await show(n, at);
        return true;
      }
    : null;
  const once = can ? set.filter((n) => !n.reminder_repeat && !n.deleted && timeOf(n) <= now && now - timeOf(n) < (n.reminder_sent ? JUST_NOW : TOO_LATE)) : [];
  const repeating = set.filter((n) => n.reminder_repeat).map((n) => [n, wentOn(looked.get(n.id), n, now) ? looked.get(n.id) : n]);
  looked = new Map(repeating.map(([n, was]) => [n.id, was]));
  const turns = repeating.filter(([, was]) => timeOf(was) <= now);
  if (!once.length && !turns.length) return;
  const work = async () => {
    for (const n of once) await ring(n, timeOf(n));
    if (turns.length) await (await import('./reminderTurns')).takeTurns(turns, now, ring);
  };
  // Browsers wake background tabs at the same moment: one tab does what is due, the others look again next time.
  if (navigator.locks) await navigator.locks.request('reminders', { ifAvailable: true }, (mine) => mine && work());
  else await work();
}

async function show(n, at) {
  const reg = await navigator.serviceWorker.getRegistration();
  const secret = n.locked || n.encrypted;
  const title = secret ? t('Locked note') : n.title || t('Note reminder');
  const opts = {
    body: secret ? t('Reminder') : firstWords(n),
    tag: `reminder-${n.id}`,
    renotify: true, // an earlier reminder of this note may still be on screen
    timestamp: at,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    // What the service worker needs for a press on it (public/push-sw.js).
    data: { url: `/note/${n.id}?rang=${at}`, note: n.id, at, repeats: !!n.reminder_repeat },
  };
  try {
    // (Only a service worker's may have buttons.)
    if (reg?.active) await reg.showNotification(title, { ...opts, actions: [{ action: 'snooze', title: t('Snooze 1 hour') }, { action: 'done', title: t('Done') }] });
    else new Notification(title, opts);
  } catch {
    /* the browser doesn't want to: the note still says that it rang */
  }
}

// Sign-out: this device stops getting the account's reminders, and those on its screen go: they say what is in the notes, and
// their buttons work without signing in. The next account turns reminders on itself.
onSignOut('push', async () => {
  currentUser = null;
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null);
  (await reg?.getNotifications?.().catch(() => null))?.forEach((n) => n.close());
  await disablePush();
});
