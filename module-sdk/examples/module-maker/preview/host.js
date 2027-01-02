// The maker plays the app for the module in the preview: it answers what the module asks with module-sdk/notes-sdk.js. The app's own side of it is
// src/modules/custom/bridge.js, which brings the app's words and database along; this one is small, and says the same: host.test.js asks both and compares.
// What it does besides is to tell of every call (onCall), for the messages under the preview.
import { cleanBar } from '../../../../src/modules/custom/bar.js';
import { fileName, pictureType } from '../../../../src/modules/custom/pictures.js';

// (Without a prototype: the method is the module's own word, and `constructor` is not one of ours.)
/** What the made-up server answers, and the permission each needs. */
export const SERVER_METHODS = {
  __proto__: null,
  'notes.list': 'notes.read',
  'notes.get': 'notes.read',
  'notes.create': 'notes.write',
  'notes.update': 'notes.write',
  'notes.updateMany': 'notes.write',
  'labels.list': 'labels.read',
  'labels.rename': 'notes.write',
  'storage.get': 'storage',
  'storage.list': 'storage',
  'storage.set': 'storage',
  'storage.delete': 'storage',
  'packages.asked': 'packages',
  'gallery.list': 'gallery',
  'gallery.get': 'gallery',
  'gallery.take': 'gallery',
  'gallery.remove': 'gallery',
};
const INVALID = -32600;
const NOT_FOUND = -32601;
const APP_ERROR = -32000;
const ACTED_FOR = 20_000; // ms that a click counts
const REVEAL_FOR = 1000;
const MAX_HEIGHT = 20_000;
const MAX_CODE = 100_000;
const SAME_PRESS = 5000; // ms that a browser may still count the press that saved a picture
const LAST_WORDS = 2000; // ms that a frame which is gone may still be heard: what it keeps (storage.*) is sent as it goes

const rpcError = (code, message, data) => ({ code, message, ...(data && { data }) });
const isPath = (to) => typeof to === 'string' && /^\/(?![/\\])[^\s]*$/.test(to) && to.length <= 500;
function makesNote(to) {
  try {
    return /^\/+new\/*$/i.test(decodeURIComponent(new URL(to, 'http://app').pathname));
  } catch {
    return false;
  }
}
/** Whether the person has just done something: in a note only what they did in the module itself counts, but for a menu action. */
const justActed = (slot, frame) => slot.type === 'note_action' || ((navigator.userActivation?.isActive ?? true) && (slot.type === 'page' || document.activeElement === frame));

/**
 * Listen to one frame: makeHost({ frame, module, slot, … }).
 *   frame     the iframe; what anything else says is ignored
 *   module    { id, name, version }; slot: { type, title, language? }; context: what it shows, { code, … } or { note }
 *   theme     as the SDK has it; language; granted: the permissions (all of them: what people make here has no optional ones);
 *             features: the app's own that are on
 *   font      async () => { css }: the files of the app's font, where its theme has a fontId
 *   answer    async (method, params) => what the server says, or an error with `code` and `data`
 *   upload    async (file) => { id, url, … }
 *   ui        { toast, openNote, navigate, saveFile, resize?, reveal?, close?, update?, draft?, bar?, barSearch? }, as in the app
 *   onHello   the module said hello: its page can be shown
 *   onCall    ({ method, params, result?, error? }) after each call
 * Gives { theme(next), context(next), changed(changes), press(rev, id, value), dispose() }.
 */
export function makeHost({ frame, module, slot, context = {}, theme, language, granted = [], features = [], font, answer, upload, ui, onHello, onCall, acted = () => justActed(slot, frame), target = window }) {
  let now = { theme, context };
  let actedAt = -Infinity;
  let savedAt = -Infinity; // when a picture was saved
  let unspentAt = -Infinity; // like actedAt, without the press that it was saved for
  let over = false;
  const from = frame.contentWindow;
  // (Firefox and Safari don't say any more who sent what a frame says as it goes, so it brings a word that only this one was told.)
  const bye = `${Math.random()}-${Math.random()}`;
  const post = (message) => frame.contentWindow?.postMessage({ jsonrpc: '2.0', ...message }, '*');
  const need = (permission) => {
    if (!granted.includes(permission)) throw rpcError(APP_ERROR, `Not allowed: ${permission}`, { code: 'consent_needed', permission });
  };
  const afterAct = (within = ACTED_FOR, at = actedAt) => {
    if (Date.now() - at >= within) throw rpcError(APP_ERROR, 'This works only right after a click or a key press', { code: 'no_click' });
  };
  const fromServer = async (ask) => {
    try {
      return (await ask()) ?? null;
    } catch (e) {
      throw rpcError(APP_ERROR, e.message || 'Request failed', { ...e.data, code: e.code || 'network' });
    }
  };

  const handlers = {
    __proto__: null,
    'host.hello'() {
      onHello?.();
      return { hostApi: 2, module, slot, context: now.context, theme: now.theme, language, granted, features, bye, ...(ui.bar && { bar: true }) };
    },
    'host.font': async () => (now.theme?.fontId && (await font?.())) || { css: '' },
    'ui.toast'({ message } = {}) {
      if (typeof message !== 'string' || !message.trim()) throw rpcError(INVALID, 'ui.toast needs a message');
      ui.toast(message.trim().slice(0, 200));
    },
    'ui.openNote'({ id } = {}) {
      if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id)) throw rpcError(INVALID, 'ui.openNote needs a note id');
      afterAct();
      ui.openNote(id);
    },
    'ui.navigate'({ to } = {}) {
      if (!isPath(to)) throw rpcError(INVALID, 'ui.navigate takes a path in the app, like /settings');
      if (makesNote(to)) need('notes.write');
      afterAct();
      ui.navigate(to);
    },
    'ui.resize'({ height } = {}) {
      if (typeof height !== 'number' || !(height >= 0)) throw rpcError(INVALID, 'ui.resize needs a height in pixels');
      return { height: ui.resize ? ui.resize(Math.min(Math.ceil(height), MAX_HEIGHT)) : null };
    },
    'ui.reveal'({ top, bottom } = {}) {
      if (![top, bottom].every((n) => Number.isFinite(n) && Math.abs(n) <= MAX_HEIGHT) || bottom < top) throw rpcError(INVALID, 'ui.reveal needs { top, bottom } in pixels');
      afterAct(REVEAL_FOR);
      ui.reveal?.(top, bottom);
    },
    async 'ui.saveFile'({ file, name } = {}) {
      const type = await pictureType(file);
      if (!type) throw rpcError(INVALID, 'ui.saveFile needs a PNG, JPEG or WebP picture as a Blob');
      afterAct(ACTED_FOR, unspentAt);
      savedAt = Date.now();
      unspentAt = -Infinity; // (one press saves one picture)
      ui.saveFile(file, fileName(name, type));
      return { saved: true, shared: false };
    },
    async 'uploads.add'({ file, name } = {}) {
      need('uploads');
      const type = await pictureType(file);
      if (!type) throw rpcError(APP_ERROR, 'uploads.add needs a PNG, JPEG, WebP or GIF picture as a Blob', { code: 'not_a_picture' });
      return fromServer(() => upload(new File([file], fileName(name, type), { type })));
    },
    'uploads.again'() {
      need('uploads');
      throw rpcError(APP_ERROR, "This upload isn't known here", { code: 'gone' });
    },
    // (There is nothing to install it in.)
    'packages.offer'() {
      need('packages');
      throw rpcError(APP_ERROR, "The preview can't take a package. Installed, the app shows its window here.", { code: 'not_here' });
    },
    // (Nor is there anybody to share it with.)
    'gallery.share'() {
      need('gallery');
      throw rpcError(APP_ERROR, "The preview can't share anything. Installed, the app asks in a window here.", { code: 'not_here' });
    },
    'gallery.report'() {
      need('gallery');
      throw rpcError(APP_ERROR, "The preview can't report anything. Installed, the app asks in a window here.", { code: 'not_here' });
    },
    'permissions.ask'({ names } = {}) {
      if (!Array.isArray(names) || !names.length || names.length > 20 || names.some((name) => typeof name !== 'string')) throw rpcError(INVALID, 'permissions.ask needs the names of permissions');
      const other = names.find((name) => !granted.includes(name));
      if (other !== undefined) throw rpcError(APP_ERROR, `"optionalPermissions" in module.json doesn't list ${other.slice(0, 40)}`, { code: 'not_declared', permission: other });
      return { granted: true };
    },
    'ui.close': () => ui.close?.(),
    'bar.set'(given) {
      if (!ui.bar) throw rpcError(APP_ERROR, 'There is no app bar here', { code: 'no_bar' });
      let clean;
      try {
        clean = cleanBar(given);
      } catch (e) {
        throw rpcError(INVALID, e.message);
      }
      ui.bar(clean);
    },
    'bar.search': () => ui.barSearch?.(),
    'block.update'({ code, was } = {}) {
      if (typeof code !== 'string' || code.length > MAX_CODE || typeof was !== 'string') throw rpcError(INVALID, 'block.update needs the new code and the code it was');
      need('notes.write');
      if (!ui.update) throw rpcError(APP_ERROR, "This note can't be changed here", { code: 'read_only' });
      ui.update(code.replace(/\r\n?/g, '\n'), was);
    },
    'block.draft'({ text, code, was } = {}) {
      if (typeof text !== 'string' || text.length > MAX_CODE) throw rpcError(INVALID, 'block.draft needs the text');
      const whole = typeof code === 'string' && code.length <= MAX_CODE && typeof was === 'string';
      ui.draft?.(text, whole ? { code: code.replace(/\r\n?/g, '\n'), was } : null);
    },
  };

  async function take(id, method, params) {
    try {
      let result;
      if (handlers[method]) result = await handlers[method](params);
      else if (SERVER_METHODS[method]) {
        need(SERVER_METHODS[method]);
        if (method === 'gallery.remove') afterAct();
        result = await fromServer(() => answer(method, params || {}));
      } else throw rpcError(NOT_FOUND, `Unknown method ${String(method).slice(0, 40)}`);
      onCall?.({ method, params, result });
      if (id !== undefined) post({ id, result: result ?? null });
    } catch (e) {
      const error = typeof e?.code === 'number' ? e : rpcError(APP_ERROR, String(e?.message || e), e?.code ? { code: e.code } : undefined);
      onCall?.({ method, params, error });
      if (id !== undefined) post({ id, error });
    }
  }
  const onMessage = (e) => {
    const m = e.data;
    const there = frame.contentWindow;
    if (there ? over || e.source !== there : !(e.source ? e.source === from : m?.bye === bye)) return;
    if (m?.jsonrpc !== '2.0' || typeof m.method !== 'string' || !['undefined', 'number', 'string'].includes(typeof m.id)) return;
    if (!there && !m.method.startsWith('storage.')) return;
    if (acted()) {
      actedAt = Date.now();
      if (actedAt - savedAt > SAME_PRESS) unspentAt = actedAt;
    }
    take(m.id, m.method, m.params && typeof m.params === 'object' ? m.params : undefined);
  };
  target.addEventListener('message', onMessage);

  return {
    theme(next) {
      now = { ...now, theme: next };
      post({ method: 'host.theme', params: next });
    },
    context(next) {
      now = { ...now, context: next || {} };
      post({ method: 'host.context', params: now.context });
    },
    changed: (changes) => granted.includes('events') && post({ method: 'notes.changed', params: { changes } }),
    /** Something of the module's in the app bar was pressed or typed in. */
    press(rev, id, value) {
      savedAt = -Infinity;
      post({ method: 'host.bar', params: { rev, id, ...(value !== undefined && { value }) } });
    },
    dispose() {
      over = true;
      setTimeout(() => target.removeEventListener('message', onMessage), LAST_WORDS);
    },
  };
}
