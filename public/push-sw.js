/* Push and notification handlers, imported into the generated service worker. */

/* The app's language and the few texts needed here, left in a cache by src/i18n/index.js: { lang, words }. */
async function appLanguage() {
  try {
    const saved = await (await caches.open('settings')).match('/__language');
    return (saved && (await saved.json())) || {};
  } catch {
    return {};
  }
}

/* An app update brings a new language file. Fetch it before the update takes over, so the app still opens in
   its language offline. Never stops the update: without the file the app fetches it when it opens. */
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const { lang } = await appLanguage();
      if (!lang || lang === 'en') return;
      const files = await (await fetch('/locales.json', { cache: 'no-store' })).json();
      if (files[lang]) await (await caches.open('languages')).add(`/${files[lang]}`);
    })().catch(() => {}),
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Reminder', body: event.data && event.data.text() };
  }
  event.waitUntil(
    Promise.all([appLanguage(), shownBefore(data)]).then(([{ lang, words = {} }, shown]) => {
      /* The server names a note without a title "Note reminder", a locked one "Locked note", and one without text "Reminder". */
      const say = (text) => words[text] || text;
      const tag = data.tag || (data.note_id ? `reminder-${data.note_id}` : undefined);
      return self.registration.showNotification(say(data.title || 'Note reminder'), {
        body: say(data.body || ''),
        lang,
        tag,
        /* A new reminder alerts even while an older one of the same note is on screen. One the app has shown already
           doesn't alert again, but browsers insist that every push shows something. */
        ...(shown ? { silent: true } : { renotify: !!tag }),
        timestamp: Date.parse(data.at) || Date.now(),
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        data: { url: data.url || (data.note_id ? `/note/${data.note_id}` : '/') },
      });
    }),
  );
});

/* Whether this device has shown this reminder before; from now on it has. The app keeps the same list (firstTime in
   src/push.js), so a reminder alerts once whichever of the two comes first, or when the server had to send it again. */
async function shownBefore({ note_id, at }) {
  if (!note_id || !Date.parse(at)) return false;
  try {
    const cache = await caches.open('reminders');
    const key = `/__shown/${note_id}@${Date.parse(at)}`;
    if (await cache.match(key)) return true;
    await cache.put(key, new Response(''));
  } catch {
    /* no cache: show it */
  }
  return false;
}

/* The browser dropped or replaced this device's push subscription. Only the app can register the new one, so tell it
   when it is open; otherwise it notices by itself when it is opened next (refreshPush in src/push.js). */
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((list) => list.forEach((c) => c.postMessage({ type: 'push-changed' }))),
  );
});
/* Asks an open window to go to url itself, so it keeps what is being typed there (src/App.jsx). False when it
   doesn't answer: an older version of the app, or the sign-in page. */
function askToOpen(client, url) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => resolve(true);
    client.postMessage({ type: 'open', url }, [port2]);
    setTimeout(() => resolve(false), 1500);
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((c) => c.focused) || windows.find((c) => c.visibilityState === 'visible') || windows[0];
      if (!open) return self.clients.openWindow(url);
      const answer = askToOpen(open, url);
      await open.focus().catch(() => {});
      if (await answer) return undefined;
      return open.navigate(url).catch(() => self.clients.openWindow(url));
    })(),
  );
});

/* Web Share Target: other apps share text, links, images or audio into a new note. */
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || url.origin !== self.location.origin || url.pathname !== '/share-target') return;
  event.respondWith(
    (async () => {
      const form = await event.request.formData();
      const cache = await caches.open('share-target');
      const id = Date.now().toString(36);
      const files = form.getAll('files').filter((f) => f && typeof f !== 'string' && f.size);
      const meta = {
        title: form.get('title') || '',
        text: form.get('text') || '',
        url: form.get('url') || '',
        files: files.map((f, i) => ({ key: `/share-target/${id}/${i}`, name: f.name, type: f.type })),
      };
      await Promise.all(
        files.map((f, i) => cache.put(`/share-target/${id}/${i}`, new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream' } }))),
      );
      await cache.put(`/share-target/${id}/meta`, new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }));
      return Response.redirect(`/new?shared=${id}`, 303);
    })(),
  );
});
