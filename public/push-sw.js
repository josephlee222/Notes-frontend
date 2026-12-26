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
    appLanguage().then(({ lang, words = {} }) => {
      /* The server names a note without a title "Note reminder", and one without text "Reminder". */
      const say = (text) => words[text] || text;
      return self.registration.showNotification(say(data.title || 'Note reminder'), {
        body: say(data.body || ''),
        lang,
        tag: data.tag || (data.note_id ? `reminder-${data.note_id}` : undefined),
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        data: { url: data.url || (data.note_id ? `/note/${data.note_id}` : '/') },
      });
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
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
