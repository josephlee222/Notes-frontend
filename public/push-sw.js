/* Push and notification handlers, imported into the generated service worker. */

/* What the app leaves in a cache for this file every time it starts (src/i18n/index.js): its language, the few texts needed
   here, and where the API is, '' for this origin. { lang, words, api } */
async function fromApp() {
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
      const { lang } = await fromApp();
      if (!lang || lang === 'en') return;
      const files = await (await fetch('/locales.json', { cache: 'no-store' })).json();
      if (files[lang]) await (await caches.open('languages')).add(`/${files[lang]}`);
    })().catch(() => {}),
  );
});

/* The same for the font that was chosen, where the update has other files of it. The app leaves the names of the ones it has
   here (src/fonts/load.js): nothing while it is the usual font. */
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const saved = await (await caches.open('settings')).match('/__fonts');
      if (!saved) return;
      const names = await saved.json();
      const files = await (await fetch('/fonts.json', { cache: 'no-store' })).json();
      const cache = await caches.open('look-fonts');
      const add = async (file) => (await cache.match(file)) || cache.add(file);
      await Promise.allSettled(names.filter((name) => files[name]).map((name) => add(`/${files[name]}`)));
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
    Promise.all([fromApp(), shownBefore(data)]).then(async ([{ lang, words = {} }, shown]) => {
      /* Snoozed or finished here while the message was on its way. Browsers insist that every push shows something, so it goes
         again at once; those with buttons (not Safari) do without it while the app is in view. */
      const dealt = shown === 'done';
      if (dealt && self.Notification?.maxActions && (await openWindows()).some((c) => c.visibilityState === 'visible')) return;
      /* The server names a note without a title "Note reminder", a locked one "Locked note", and one without text "Reminder". */
      const say = (text) => words[text] || text;
      const at = Date.parse(data.at);
      const tag = data.tag || (data.note_id ? `reminder-${data.note_id}` : undefined);
      await self.registration.showNotification(say(data.title || 'Note reminder'), {
        body: say(data.body || ''),
        lang,
        tag,
        /* A new reminder alerts even while an older one of the same note is on screen. One the app has shown already
           doesn't alert again. */
        ...(shown === undefined ? { renotify: !!tag } : { silent: true }),
        timestamp: at || Date.now(),
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        /* (Browsers that have no buttons leave them out: there the note itself offers the same.) */
        actions: data.note_id && at ? [{ action: 'snooze', title: say('Snooze 1 hour') }, { action: 'done', title: say('Done') }] : [],
        data: { url: data.url || (data.note_id ? `/note/${data.note_id}` : '/'), note: data.note_id, at, act: data.act, repeats: data.repeats },
      });
      if (dealt) (await self.registration.getNotifications({ tag })).forEach((n) => n.close());
    }),
  );
});

const shownKey = (note, at) => `/__shown/${note}@${at}`;

/* Whether this device has shown this reminder before: undefined, '', or 'done' when it was dealt with here too. From now on
   it has. The app keeps the same list (firstTime and dealtWith in src/push.js), so a reminder alerts once whichever of the two
   comes first, or when the server had to send it again. */
async function shownBefore({ note_id, at }) {
  if (!note_id || !Date.parse(at)) return undefined;
  try {
    const cache = await caches.open('reminders');
    const key = shownKey(note_id, Date.parse(at));
    const before = await cache.match(key);
    if (before) return await before.text();
    await cache.put(key, new Response(''));
  } catch {
    /* no cache: show it */
  }
  return undefined;
}

/* Snoozed or finished with a button: a push of it that comes later doesn't bring it back. */
async function dealtWith({ note, at }) {
  await caches.open('reminders').then((c) => c.put(shownKey(note, at), new Response('done'))).catch(() => {});
}

/* The browser dropped or replaced this device's push subscription. Only the app can register the new one, so tell it
   when it is open; otherwise it notices by itself when it is opened next (refreshPush in src/push.js). */
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((list) => list.forEach((c) => c.postMessage({ type: 'push-changed' }))),
  );
});

const openWindows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

/* Asks an open window to do something (src/App.jsx). Resolves to its answer, or to undefined when it doesn't give one: it is
   asleep, an older version of the app, or the sign-in page. */
const ANSWER = 1500;
function ask(client, message) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (e) => resolve(e.data);
    client.postMessage(message, [port2]);
    setTimeout(resolve, ANSWER);
  });
}

/* Opens a page of the app: in an open window, which goes there itself and so keeps what is being typed in it, or a new one. */
async function openPage(url) {
  const windows = await openWindows();
  const open = windows.find((c) => c.focused) || windows.find((c) => c.visibilityState === 'visible') || windows[0];
  if (!open) return self.clients.openWindow(url);
  const answer = ask(open, { type: 'open', url });
  await open.focus().catch(() => {});
  if (await answer) return undefined;
  return open.navigate(url).catch(() => self.clients.openWindow(url));
}

self.addEventListener('notificationclick', (event) => {
  const { notification, action } = event;
  notification.close();
  event.waitUntil(action ? press(notification, action) : openPage((notification.data && notification.data.url) || '/'));
});

/* A button on a reminder: 'snooze' or 'done'. The server does it, for whoever has the token that came with the push. When it
   can't be reached, or the app showed the reminder and there is no token, an open window does it in its own copy of the
   note, which works offline and goes up later. */
async function press(notification, action) {
  const { url, note, at, act, repeats } = notification.data;
  if (repeats && action === 'done') {
    /* Its next time is set already. What is left is the bar in the note, where that is open. */
    (await openWindows()).forEach((c) => c.postMessage({ type: 'reminder', action, note, at }));
    return dealtWith(notification.data);
  }
  const status = act ? await askServer(act, action) : 0;
  const windows = await openWindows();
  if (status === 200 || status === 409) windows.forEach((c) => c.postMessage({ type: 'reminder-changed' }));
  if (status === 200) return dealtWith(notification.data);
  /* 409: the reminder was moved, snoozed or removed since. Another refusal, of an old token say, needn't stop the app.
     by: a window that wakes up later leaves it. */
  const by = Date.now() + ANSWER;
  const answers = status === 409 ? [false] : await Promise.all(windows.map((c) => ask(c, { type: 'reminder', action, note, at, by })));
  if (answers.includes(true)) return dealtWith(notification.data);
  if (status || answers.includes(false)) return action === 'snooze' ? openPage(url) : undefined;
  if (!act) return openPage(url); /* the app does it once it is open */
  return showAgain(notification);
}

/* The status of the API's answer, 0 when there is none, or only one that says it can't now. */
async function askServer(token, action) {
  try {
    const { api = '' } = await fromApp();
    const { status } = await fetch(`${api}/api/reminders/act`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, action, minutes: 60 }),
      signal: AbortSignal.timeout(8000),
    });
    return status === 429 || status >= 500 ? 0 : status;
  } catch {
    return 0;
  }
}

/* Puts a reminder back, without a sound, for another try. */
async function showAgain({ title, body, lang, tag, timestamp, icon, badge, actions, data }) {
  const { words = {} } = await fromApp();
  const line = 'No connection. Try again in a moment.';
  const said = data.said || body;
  return self.registration.showNotification(title, {
    body: `${words[line] || line}\n${said}`,
    lang,
    tag,
    silent: true,
    timestamp,
    icon,
    badge,
    actions,
    data: { ...data, said },
  });
}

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
