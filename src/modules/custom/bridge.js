// The app's side of the custom module protocol (host API 2; modules made for 1 work the same). A module's page runs in a frame with no
// origin (sandbox="allow-scripts allow-forms", no allow-same-origin), so it can't read the app's storage
// or token. It talks to the app with JSON-RPC 2.0 messages over postMessage; module-sdk/notes-sdk.js is
// the module's side.
//
//   module -> app   { jsonrpc: '2.0', id, method, params }   a request; the app answers { id, result } or
//                                                            { id, error: { code, message, data: { code } } }
//   app -> module   { jsonrpc: '2.0', method: 'host.theme', params: theme }       when the theme changes
//                   { jsonrpc: '2.0', method: 'host.context', params: context }   when what the slot shows changes
//                   { jsonrpc: '2.0', method: 'host.granted', params: { granted } }   when the person allowed something more, or
//                                                   took it back
//                   { jsonrpc: '2.0', method: 'host.bar', params: { rev, id, value? } }   when something of the module's in the
//                                                   app bar was pressed or typed in (see bar.js)
//                   { jsonrpc: '2.0', method: 'notes.changed', params: { changes: [{ id, type, updated_at }] } }
//                                                   with the events permission, when the person's notes change
//
// Requests: host.hello (first call: host API, module, slot, context, theme, language, granted permissions, optional ones, the app's
// features the person has on), permissions.ask (ask the person for some of the optional ones), ui.toast, ui.openNote, ui.navigate, ui.resize (the page's height, for slots that fit
// their content), ui.reveal (scroll a part of such a page into view), ui.close (panels and menu actions), bar.set (what a page has in the app bar, see
// bar.js) and bar.search (put the cursor in its search), block.update (a code block's new text), block.draft (what is being
// typed in the block and isn't in that text yet), ui.saveFile (hand the person a picture the module made), uploads.add (a
// picture for the person's files), uploads.again (one that was on its way when the page was left), packages.offer (show the
// person a module package that the module made; a page only), gallery.share and gallery.report (the same for something to share with others, or what
// is wrong with what they shared), and the server methods (notes.*, labels.*, storage.*, packages.asked and the others of gallery.*, listed
// below). Those, uploads.add, packages.offer and the two of the gallery need the permission the person agreed to and are checked again by the server.
//
// ui.openNote, ui.navigate and ui.reveal take the person elsewhere, ui.saveFile puts something on their device, gallery.remove takes something
// away from others, and packages.offer, gallery.share, gallery.report and permissions.ask open a window over the app, so they work only after a
// click or key of theirs (see justActed), and the address of a new note only with notes.write.
//
// What module.json lists as "optionalPermissions" isn't asked for when the module is opened. The module asks for it when somebody
// wants what needs it, and the app's own window (PermissionQuestion.jsx) says what that is, without a word of the module's.
//
// A module can't save or install a package, or ask an admin for it: it only offers one. The app's own window (PackageOffer.jsx) says what the
// server found in it, and the person decides there. Once that is closed the module hears { saved, installed, asked }: whether they saved the
// zip, and the version that an admin installed or that somebody else asked an admin for, or null. packages.asked says what became of those.
// It is the same with the gallery: what the person presses in the app's window (GalleryShare.jsx) is what the server hears, and no call of a module's
// shares anything.
//
// When the person leaves a page, its frame is taken away at once. What the page still keeps then (storage.*, sent on pagehide)
// is kept, though nobody hears the answer. Firefox and Safari no longer say who sent it, so such a call carries `bye`, a word
// that only this frame was told (host.hello).
//
// The context depends on the slot: a code block gets { code, language, editable }, a side panel and a note menu action
// get { note: { id, permission, updated_at } } (its text needs notes.read), a page gets { gallery: id } where its
// address names something in the module's gallery that it is to show (/m/<id>?gallery=<id>), and {} otherwise.
import { shorten } from '../../format';
import { language } from '../../i18n';
import { onSignOut } from '../../session';
import { cleanBar } from './bar';
import { isItemId, itemToShare, TITLE_MAX } from './gallery';
import { fileName, isPackage, packageName, pictureType } from './pictures';

export const HOST_API = 2;

// These tables have no prototype: the method is the module's own word, and `constructor` is not one of ours.
/** Server methods and the permission each needs (mirrors app/modules/custom/rpc.py). */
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

// JSON-RPC error codes. Application errors carry the server's own code (consent_needed, conflict...) in data.code.
const INVALID = -32600;
const NOT_FOUND = -32601;
const APP_ERROR = -32000;

const rpcError = (code, message, data) => ({ code, message, ...(data ? { data } : {}) });

/** A path inside the app a module may send people to (no other sites, no protocol tricks). */
export const safeAppPath = (to) => typeof to === 'string' && /^\/(?![/\\])[^\s]*$/.test(to) && to.length <= 500;

/** Whether opening this path makes a note (pages/NewNote.jsx), however the router would still understand it. */
export function makesNote(to) {
  try {
    return /^\/+new\/*$/i.test(decodeURIComponent(new URL(to, 'http://app').pathname));
  } catch {
    return false; // no page has such an address
  }
}

/**
 * Whether the focus went from the app's own button into a module's frame, asked when the window lost it. Safari leaves it on that button as well,
 * names that one when asked, and doesn't let it go: what is pressed in the module would count as nothing. (Which of the frames it is in it doesn't say.)
 */
export const wentInside = (doc = document) => doc.hasFocus() && !!doc.activeElement && doc.activeElement !== doc.body && doc.activeElement.tagName !== 'IFRAME';
let inside = false;
globalThis.addEventListener?.('blur', () => (inside = wentInside()));
for (const type of ['focus', 'pointerdown', 'keydown']) globalThis.addEventListener?.(type, () => (inside = false), { capture: true });
/**
 * Whether the person has just done something: in the app or the module (browsers count a click in a frame for the page
 * around it too). Inside a note only what they did in the module itself: they came to read or write, and typing isn't
 * asking to go elsewhere. A menu action is what they just asked for, but not `again`.
 */
const justActed = (slot, frame, again) =>
  (slot?.type === 'note_action' && !again) || ((navigator.userActivation?.isActive ?? true) && (!slot || slot.type === 'page' || document.activeElement === frame || inside));
// What someone asks for may need a few answers from the server first, on a slow line. Browsers count a click for 5 s.
const ACTED_FOR = 20_000;
// Scrolling is an answer to that press or none: any later, and it takes the page out of the hands of whoever scrolls on.
const REVEAL_FOR = 1000;

/** Whether a server method changes notes. */
export const isWrite = (method) => SERVER_METHODS[method] === 'notes.write';

// Taller than anything a frame should ask for; each slot has its own, lower limit.
const MAX_HEIGHT = 20000;
// The longest text a module may give its code block.
const MAX_CODE = 100_000;
// How long a frame that is gone may still be heard: its last calls were sent before that.
const LAST_WORDS = 2000;
// One press saves one picture. For so long after it, a browser may still count the same press.
const SAME_PRESS = 5000;
// And "Not now" is no press for the next question: nobody gets from there to a button of the module's in less than this.
const TO_PRESS_AGAIN = 1000;

// The last uploads that a module gave a name of its own: `${module id} ${name}` -> the answer to come. They go on when the frame
// that asked is taken away, and the page asks for them when it is opened again (uploads.again).
const sent = new Map();
const SENT = 50;
onSignOut('moduleUploads', () => sent.clear());

/**
 * Listen to one module frame. `frame` is the iframe element; messages from anything else are ignored.
 * slot: the module.json slot shown ({ type, title, language }); context: what it shows (see above).
 * call(method, params): the server call (Api.moduleCall bound to the module). upload(file): sends a picture there, for
 * { result }. optional: the permissions that the module may ask for. ui: { toast, openNote, navigate, saveFile(blob, name), ask?, offer?, share?, report?, resize?,
 * reveal?, close?, update?, draft?, bar?, barSearch? }; ask(names) asks the person for permissions, for true when they allow them; offer(zip, name)
 * shows what a package is, for { saved, installed } once that is closed; share(item) asks whether that goes into the gallery, for { id, revision } or null,
 * and report({ id, title }) what is wrong with something there, for true when that was sent; resize(height) returns the height given, reveal(top, bottom) scrolls, update(code, was) changes the
 * code block, or throws an error with a `code`; draft(text, whole) hears what is typed there and not in it yet, and
 * the { code, was } to change the block with that in it (or null); bar(what cleanBar() gives) draws it in the app bar and
 * barSearch() goes to its search: the module hears that it can use them. features: ids of the app's own features this person
 * has on. acted(again): whether the person has just done something; again: what opened the module doesn't count. speaks(): the language the module is told. Returns { theme(next), granted(next), context(next), changed(changes), press(rev, id, value), dispose() }; onHello runs when the
 * module says hello (the page then shows the frame).
 */
export function connectModule({ frame, module, slot, context, theme, granted, optional = [], features = [], call, upload, ui, onHello, acted = (again) => justActed(slot, frame, again), speaks = language, target = window }) {
  let state = { theme, granted: granted || [], context: context || {} };
  // (The title as its module.json has it, in every language: a module may tell its panels apart by it.)
  const place = slot ? { type: slot.type, title: slot.written || slot.title || null, ...(slot.language ? { language: slot.language } : {}) } : { type: 'page' };
  let actedAt = 0; // as far as this module's messages tell
  const from = frame.contentWindow;
  const bye = globalThis.crypto.getRandomValues(new Uint32Array(4)).join('-');
  let over = false;
  let savedAt = -Infinity; // when a picture was saved
  let unspentAt = -Infinity; // like actedAt, without the press that it was saved for
  let asking = false; // while a window of the app's that the module opened is there
  let noAt = -Infinity; // when the person said no in such a window
  let freshAt = -Infinity; // like actedAt, without the press that they said it with
  let noFor = 0; // how long after that no press counts
  const post = (msg) => frame.contentWindow?.postMessage({ jsonrpc: '2.0', ...msg }, '*');

  const handlers = {
    __proto__: null,
    'host.hello': () => {
      onHello?.();
      return { hostApi: HOST_API, module, slot: place, context: state.context, theme: state.theme, language: speaks(), granted: state.granted, ...(ui.ask ? { optional } : {}), features, bye, ...(ui.bar ? { bar: true } : {}) };
    },
    'ui.toast': ({ message } = {}) => {
      if (typeof message !== 'string' || !message.trim()) throw rpcError(INVALID, 'ui.toast needs a message');
      ui.toast(message.trim().slice(0, 200));
      return null;
    },
    'ui.openNote': ({ id } = {}) => {
      if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id)) throw rpcError(INVALID, 'ui.openNote needs a note id');
      afterAct();
      ui.openNote(id);
      return null;
    },
    'ui.navigate': ({ to } = {}) => {
      if (!safeAppPath(to)) throw rpcError(INVALID, 'ui.navigate takes a path in the app, like /settings');
      if (makesNote(to)) need('notes.write');
      afterAct();
      ui.navigate(to);
      return null;
    },
    'ui.resize': ({ height } = {}) => {
      if (typeof height !== 'number' || !(height >= 0)) throw rpcError(INVALID, 'ui.resize needs a height in pixels');
      // Slots with a size of their own (a page, a side panel) ignore it.
      return { height: ui.resize ? ui.resize(Math.min(Math.ceil(height), MAX_HEIGHT)) : null };
    },
    'ui.reveal': ({ top, bottom } = {}) => {
      if (![top, bottom].every((n) => Number.isFinite(n) && Math.abs(n) <= MAX_HEIGHT) || bottom < top) throw rpcError(INVALID, 'ui.reveal needs { top, bottom } in pixels');
      afterAct(REVEAL_FOR);
      ui.reveal?.(top, bottom);
      return null;
    },
    'ui.saveFile': async ({ file, name } = {}) => {
      const type = await pictureType(file);
      if (!type) throw rpcError(INVALID, 'ui.saveFile needs a PNG, JPEG or WebP picture as a Blob');
      if (Date.now() - unspentAt >= ACTED_FOR) throw noClick();
      savedAt = Date.now();
      unspentAt = -Infinity;
      const how = await ui.saveFile(new Blob([file], { type }), fileName(name, type));
      return { saved: !!how, shared: how === 'shared' };
    },
    'uploads.add': async ({ file, name, id } = {}) => {
      need('uploads');
      const type = await pictureType(file);
      if (!type) throw rpcError(APP_ERROR, 'uploads.add needs a PNG, JPEG, WebP or GIF picture as a Blob', { code: 'not_a_picture' });
      const made = fromServer(() => upload(new File([file], fileName(name, type), { type })));
      if (typeof id === 'string' && id.length <= 64) {
        sent.set(`${module.id} ${id}`, made);
        if (sent.size > SENT) sent.delete(sent.keys().next().value);
      }
      return made;
    },
    'uploads.again': ({ id } = {}) => {
      need('uploads');
      const made = sent.get(`${module.id} ${id}`);
      if (!made) throw rpcError(APP_ERROR, "This upload isn't known here", { code: 'gone' });
      return made;
    },
    'packages.offer': async ({ file, name } = {}) => {
      need('packages');
      if (!ui.offer) throw rpcError(APP_ERROR, 'Only a page can offer a package', { code: 'not_here' });
      if (!(await isPackage(file))) throw rpcError(INVALID, 'packages.offer needs a zip of up to 10 MB as a Blob');
      const answer = await inWindow(async () => {
        const how = await ui.offer(new Blob([file], { type: 'application/zip' }), packageName(name));
        return (how?.saved || how?.installed || how?.asked) && how;
      });
      return { saved: !!answer?.saved, installed: answer?.installed || null, asked: answer?.asked || null };
    },
    'gallery.share': async (given) => {
      need('gallery');
      if (!ui.share) throw rpcError(APP_ERROR, 'Only a page can share something', { code: 'not_here' });
      let item;
      try {
        item = itemToShare(given);
      } catch (e) {
        throw e.code ? rpcError(APP_ERROR, e.message, { code: e.code }) : rpcError(INVALID, `gallery.share: ${e.message}`);
      }
      const shared = await inWindow(() => ui.share(item));
      return shared ? { id: shared.id, revision: shared.revision } : null;
    },
    'gallery.report': async ({ id, title } = {}) => {
      need('gallery');
      if (!ui.report) throw rpcError(APP_ERROR, 'Only a page can report something', { code: 'not_here' });
      if (!isItemId(id)) throw rpcError(INVALID, 'gallery.report needs an id');
      return !!(await inWindow(() => ui.report({ id, title: typeof title === 'string' ? shorten(title.trim(), TITLE_MAX) : '' })));
    },
    'permissions.ask': async ({ names } = {}) => {
      if (!Array.isArray(names) || !names.length || names.length > 20 || names.some((name) => typeof name !== 'string')) throw rpcError(INVALID, 'permissions.ask needs the names of permissions');
      const missing = [...new Set(names)].filter((name) => !state.granted.includes(name));
      if (!missing.length) return { granted: true };
      const other = missing.find((name) => !ui.ask || !optional.includes(name));
      if (other !== undefined) throw rpcError(APP_ERROR, `"optionalPermissions" in module.json doesn't list ${other.slice(0, 40)}`, { code: 'not_declared', permission: other });
      return { granted: !!(await inWindow(() => ui.ask(missing))) };
    },
    'ui.close': () => {
      ui.close?.();
      return null;
    },
    'bar.set': (given) => {
      if (!ui.bar) throw rpcError(APP_ERROR, 'There is no app bar here', { code: 'no_bar' });
      let clean;
      try {
        clean = cleanBar(given);
      } catch (e) {
        throw rpcError(INVALID, e.message);
      }
      ui.bar(clean);
      return null;
    },
    'bar.search': () => {
      ui.barSearch?.();
      return null;
    },
    // was: the text the module worked from, so a change made meanwhile (typing, someone else) isn't lost.
    'block.update': ({ code, was } = {}) => {
      if (typeof code !== 'string' || code.length > MAX_CODE || typeof was !== 'string') throw rpcError(INVALID, 'block.update needs the new code and the code it was');
      need('notes.write');
      if (!ui.update) throw rpcError(APP_ERROR, "This note can't be changed here", { code: 'read_only' });
      ui.update(code.replace(/\r\n?/g, '\n'), was);
      return null;
    },
    // code, was: what the block's text would be with it, as for block.update.
    'block.draft': ({ text, code, was } = {}) => {
      if (typeof text !== 'string' || text.length > MAX_CODE) throw rpcError(INVALID, 'block.draft needs the text');
      const whole = typeof code === 'string' && code.length <= MAX_CODE && typeof was === 'string';
      ui.draft?.(text, whole ? { code: code.replace(/\r\n?/g, '\n'), was } : null);
      return null;
    },
  };
  const need = (permission) => {
    if (!state.granted.includes(permission)) throw rpcError(APP_ERROR, `Not allowed: ${permission}`, { code: 'consent_needed', permission });
  };

  const noClick = () => rpcError(APP_ERROR, 'This works only right after a click or a key press', { code: 'no_click' });
  const afterAct = (within = ACTED_FOR, at = actedAt) => {
    if (Date.now() - at >= within) throw noClick();
  };

  /**
   * Opens a window of the app's for the module, one at a time, and waits for what the person did there: nothing when they closed it. The next one
   * needs another press then, or the module could ask until they give in. (Where that isn't certain it gets one more, and no third.)
   */
  const inWindow = async (open) => {
    afterAct(ACTED_FOR, freshAt);
    if (asking) throw rpcError(APP_ERROR, 'A window is still open', { code: 'busy' });
    asking = true;
    const unsure = freshAt - noAt < SAME_PRESS;
    try {
      const answer = await open();
      if (!answer) {
        noAt = Date.now();
        noFor = unsure ? SAME_PRESS : TO_PRESS_AGAIN;
        freshAt = -Infinity;
      }
      return answer;
    } finally {
      asking = false;
    }
  };

  /** What the server answers, or its error in the module's terms. */
  const fromServer = async (ask) => {
    try {
      return (await ask())?.result ?? null;
    } catch (e) {
      const { error, ...data } = e.data || {};
      throw rpcError(APP_ERROR, e.message || error || 'Request failed', { ...data, code: e.code || (e.status ? `http_${e.status}` : 'network') });
    }
  };

  const answer = async (id, method, params) => {
    try {
      let result;
      if (handlers[method]) result = await handlers[method](params);
      else if (SERVER_METHODS[method]) {
        need(SERVER_METHODS[method]);
        if (method === 'gallery.remove') afterAct();
        result = await fromServer(() => call(method, params || {}));
      } else throw rpcError(NOT_FOUND, `Unknown method ${String(method).slice(0, 40)}`);
      if (id !== undefined) post({ id, result: result ?? null });
    } catch (e) {
      if (id === undefined) return;
      post({ id, error: typeof e?.code === 'number' ? e : rpcError(APP_ERROR, String(e?.message || e), e?.code ? { code: e.code } : undefined) });
    }
  };

  const onMessage = (e) => {
    const msg = e.data;
    const there = frame.contentWindow;
    if (there ? over || e.source !== there : !(e.source ? e.source === from : msg?.bye === bye)) return;
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return;
    const okId = msg.id === undefined || typeof msg.id === 'number' || typeof msg.id === 'string';
    if (!okId || (!there && !msg.method.startsWith('storage.'))) return;
    if (acted()) {
      actedAt = Date.now();
      if (actedAt - savedAt >= SAME_PRESS) unspentAt = actedAt;
    }
    if (Date.now() - noAt >= noFor && acted(noAt > -Infinity)) freshAt = Date.now();
    answer(msg.id, msg.method, msg.params && typeof msg.params === 'object' ? msg.params : undefined);
  };
  target.addEventListener('message', onMessage);

  return {
    theme(next) {
      state = { ...state, theme: next };
      post({ method: 'host.theme', params: next });
    },
    granted(next) {
      const before = state.granted;
      state = { ...state, granted: next || [] };
      // (The list comes anew with the account, mostly the same.)
      if (String(before) !== String(state.granted)) post({ method: 'host.granted', params: { granted: state.granted } });
    },
    context(next) {
      state = { ...state, context: next || {} };
      post({ method: 'host.context', params: state.context });
    },
    changed(changes) {
      if (state.granted.includes('events')) post({ method: 'notes.changed', params: { changes } });
    },
    /** Something of the module's in the app bar was pressed (id: which), or typed in (value: the text). */
    press(rev, id, value) {
      savedAt = noAt = -Infinity;
      post({ method: 'host.bar', params: { rev, id, ...(value === undefined ? {} : { value }) } });
    },
    dispose() {
      over = true;
      setTimeout(() => target.removeEventListener('message', onMessage), LAST_WORDS);
    },
  };
}

/** The theme as modules see it: colours, font, corner radius and motion (from the MUI theme). */
export function themeTokens(theme, reducedMotion) {
  const p = theme.palette;
  return {
    mode: p.mode,
    colors: {
      primary: p.primary.main,
      onPrimary: p.primary.contrastText,
      accent: p.accent?.main || p.primary.main,
      onAccent: p.accent?.contrastText || p.primary.contrastText,
      primaryContainer: p.primaryContainer?.main || p.action.selected,
      onPrimaryContainer: p.primaryContainer?.contrastText || p.text.primary,
      background: p.background.default,
      surface: p.surface?.main || p.background.default,
      paper: p.background.paper,
      text: p.text.primary,
      textMuted: p.text.secondary,
      divider: p.divider,
      hover: p.action.hover,
      error: p.error.main,
    },
    font: theme.typography.fontFamily,
    radius: theme.shape.borderRadius,
    motion: { reduced: !!reducedMotion, ease: 'cubic-bezier(0.2, 0, 0, 1)', short: 200, medium: 300 },
  };
}

/** Whether a module's call is about this note: notes.updateMany sends `ids`, and a renamed label may be on any note. */
export const isAbout = (id, method, params) => (params?.id ? params.id === id : params?.ids ? params.ids.includes(id) : method === 'labels.rename');
