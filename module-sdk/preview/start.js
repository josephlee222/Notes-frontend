// Where the preview's two pages start: "/" with the buttons, "/app/..." with the app in the frame below them.
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { askedFor, askFor, decide, lookAt, takeBack } from './packages.js';

const given = await (await fetch('/module.json')).json();
const draw = (part) => createRoot(document.getElementById('root')).render(createElement(part, given));

if (location.pathname === '/') {
  draw((await import('./Shell.jsx')).default);
} else {
  await import('../../src/backstack.js'); // (before the router, as in src/main.jsx)
  const { how } = await import('./how.js');
  localStorage.setItem('notes.lang', how.lang || 'en');
  const [{ default: App }, { Api }, { Asks }, { startLanguage }, { installFocusRing }, { installOverlayScrollbars }, server] = await Promise.all([
    import('./App.jsx'),
    import('../../src/api.js'),
    import('../../src/modules/packageAsks.js'),
    import('../../src/i18n/index.js'),
    import('../../src/focusRing.js'),
    import('../../src/overlayScrollbars.js'),
    import('./server.js'),
    import('../../src/motion/motion.css'),
    import('../../src/viewport.css'),
  ]);
  const { id } = given.manifest;
  window.preview = { changeNote: server.changeNote, startAfresh: server.startAfresh, notes: server.allNotes, fail: how.fail || '', slow: 40, consent: () => {}, takeBack: () => {} };
  Object.assign(window.preview, { decide, kept: () => server.keptBy(id), keep: (key, value) => server.keepFor(id, key, value) });
  Object.assign(Asks, { ask: askFor, takeBack });
  Object.assign(Api, { moduleCall: (from, method, params) => (method === 'packages.asked' ? server.reply(() => ({ asked: askedFor() })) : server.call(from, method, params)), moduleUpload: server.upload, offeredPackage: lookAt, moduleConsent: async (id, ...what) => (window.preview.consent(...what), []) });
  document.title = given.manifest.name;
  await startLanguage();
  installOverlayScrollbars();
  installFocusRing();
  draw(App);
}
