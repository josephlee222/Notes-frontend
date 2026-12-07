/* Push and notification handlers, imported into the generated service worker. */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Reminder', body: event.data && event.data.text() };
  }
  const title = data.title || 'Note reminder';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      tag: data.tag || (data.note_id ? `reminder-${data.note_id}` : undefined),
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      data: { url: data.url || (data.note_id ? `/note/${data.note_id}` : '/') },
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
