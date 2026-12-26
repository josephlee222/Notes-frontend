import { Api } from './api';
import { onSignOut } from './session';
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
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const r = await Api.vapidKey();
      const key = r.key || r.public_key;
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
    }
    await Api.pushSubscribe(sub.toJSON());
    remember(sub.endpoint);
    return 'subscribed';
  } catch (e) {
    console.warn('push subscribe failed', e);
    return 'error';
  }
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

// The subscription last sent to the server, for which account and when.
const REG_KEY = 'notes.pushRegistered';
const DAY = 24 * 3600e3;
let currentUser = null;
function remember(endpoint) {
  localStorage.setItem('notes.pushEndpoint', endpoint);
  localStorage.setItem(REG_KEY, JSON.stringify({ endpoint, user: currentUser, at: Date.now() }));
}

// Re-register an existing subscription with the server only when it's needed: a new or changed
// subscription, a different account on this device, or once a day so the server's copy stays
// fresh. Opening pages or refreshing the profile doesn't send it again.
let inFlight = null;
export function refreshPush(userId) {
  currentUser = userId ?? currentUser;
  if (inFlight) return inFlight;
  inFlight = (async () => {
    if ((await pushState()) !== 'subscribed') return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    let last = null;
    try {
      last = JSON.parse(localStorage.getItem(REG_KEY));
    } catch {
      last = null;
    }
    if (last && last.endpoint === sub.endpoint && last.user === currentUser && Date.now() - last.at < DAY) return;
    await Api.pushSubscribe(sub.toJSON());
    remember(sub.endpoint);
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

// Local fallback while the app is open (also covers offline): show due reminders on this device.
const SHOWN_KEY = 'notes.shownReminders';
export async function checkLocalReminders(notes) {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  const shown = new Set(JSON.parse(localStorage.getItem(SHOWN_KEY) || '[]'));
  const nowMs = Date.now();
  const reg = await navigator.serviceWorker.getRegistration();
  for (const n of notes) {
    if (!n.reminder_at || n.deleted || n.reminder_sent) continue;
    const at = new Date(n.reminder_at).getTime();
    const key = `${n.id}@${n.reminder_at}`;
    if (at > nowMs || nowMs - at > 6 * 3600e3 || shown.has(key)) continue;
    shown.add(key);
    const opts = {
      body: (n.content || '').slice(0, 120) || t('Reminder'),
      tag: `reminder-${n.id}`,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      data: { url: `/note/${n.id}` },
    };
    if (reg) reg.showNotification(n.title || t('Note reminder'), opts);
    else new Notification(n.title || t('Note reminder'), opts);
  }
  localStorage.setItem(SHOWN_KEY, JSON.stringify([...shown].slice(-200)));
}

// Sign-out: this device stops getting the account's reminders. The next account turns them on itself.
onSignOut('push', async () => {
  currentUser = null;
  await disablePush();
});
