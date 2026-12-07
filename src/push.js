import { Api } from './api';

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
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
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
    localStorage.setItem('notes.pushEndpoint', sub.endpoint);
    return 'subscribed';
  } catch (e) {
    console.warn('push subscribe failed', e);
    return 'error';
  }
}

export async function disablePush() {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await Api.pushUnsubscribe(sub.endpoint).catch(() => {});
    await sub.unsubscribe();
  }
  localStorage.removeItem('notes.pushEndpoint');
}

// Re-register an existing subscription with the server (e.g. after signing in again).
export async function refreshPush() {
  if ((await pushState()) === 'subscribed') await ensurePush();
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
      body: (n.content || '').slice(0, 120) || 'Reminder',
      tag: `reminder-${n.id}`,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      data: { url: `/note/${n.id}` },
    };
    if (reg) reg.showNotification(n.title || 'Note reminder', opts);
    else new Notification(n.title || 'Note reminder', opts);
  }
  localStorage.setItem(SHOWN_KEY, JSON.stringify([...shown].slice(-200)));
}
