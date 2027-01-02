// Notes module SDK, host API 2 (hostApi in module.json; modules made for 1 keep working). Copy this file into your
// module (module-sdk/pack.mjs does it for you) and import it from your page:
//
//   import { connect, notes, labels, storage, uploads, packages, gallery, permissions, block, bar, ui, onContext, onTheme } from './notes-sdk.js';
//   const { slot, context } = await connect();   // applies the app's theme as CSS variables
//   const { notes: list } = await notes.list({ label: 'Board/To do' });
//
// Your page runs in a sandboxed frame without an origin of its own: no cookies, localStorage or
// IndexedDB (use `storage` below), only the hosts your module.json lists under "network" (people are asked about
// each), and only pictures from there or uploaded to Notes. Everything that touches the person's notes goes through
// the app, which checks the permissions they agreed to. None of this stops a module that means harm from passing on
// what it can read, so people are told to use only modules they trust.
// (A test of something that imports this has no window.)
const own = globalThis.window;
const host = own?.parent;
const pending = new Map();
const themeListeners = new Set();
const contextListeners = new Set();
const changeListeners = new Set();
const grantListeners = new Set();
let allowed = []; // what the person allows now
let optional = []; // what may be asked for; nothing in an older app
let nextId = 1;
let current = null;
let shown = {};
let fitting = null;
let bye = ''; // the app's word for this frame (see request)
let leaving = false;
let fontId; // the font that is here, or on its way
let fontStyle = null;
let fontHere = null; // resolves once it can be drawn, or can't be had
let given = []; // texts this code block was given that the app hasn't shown back yet, oldest first: { code, at }
// (The app can make one change of several, so some never come back: don't wait for those longer than this.)
const COMES_BACK = 10_000;
const FONT_WAIT = 300; // ms (less than the app waits for a height)

const post = (msg) => host.postMessage({ jsonrpc: '2.0', ...msg }, '*');

/** An error from the app or the server. `code` says why: consent_needed, conflict, locked, rate_limited... */
export class NotesError extends Error {
  constructor(message, code, data) {
    super(message);
    this.name = 'NotesError';
    this.code = code;
    this.data = data || {};
  }
}

/** Ask the app for something. Resolves with the result, rejects with a NotesError. */
export function request(method, params = {}, timeout = 30_000) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new NotesError('The app did not answer in time', 'timeout'));
    }, timeout);
    pending.set(id, { resolve, reject, timer });
    post({ id, method, params, ...(leaving && { bye }) });
  });
}

// A window of the app takes the focus out of the page, and brings it back only to the page as a whole: here what had it gets it again.
async function inWindow(method, params) {
  const at = document.activeElement;
  try {
    return await request(method, params, 1_800_000);
  } finally {
    if (at?.isConnected && document.activeElement === document.body) at.focus({ preventScroll: true });
  }
}

// What is kept with `storage` on pagehide arrives when the person went to another page of the app and this one is taken away:
// `bye` tells the app that it is from here, which browsers don't say any more by then. (Nobody is left to hear the answer. When
// the tab is reloaded or leaves the app, it may not arrive.)
own?.addEventListener('pagehide', () => (leaving = true));
own?.addEventListener('pageshow', () => (leaving = false));

own?.addEventListener('message', (e) => {
  if (e.source !== host) return; // only the app may talk to the module
  const m = e.data;
  if (!m || m.jsonrpc !== '2.0') return;
  if (m.id != null && !m.method) {
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    clearTimeout(p.timer);
    // (-32601: an older app, which doesn't know the call.)
    if (m.error) p.reject(new NotesError(m.error.message || 'Request failed', m.error.data?.code || (m.error.code === -32601 ? 'unknown_method' : String(m.error.code)), m.error.data));
    else p.resolve(m.result);
    return;
  }
  if (m.method === 'host.theme' && m.params) applyTheme(m.params);
  if (m.method === 'host.context' && m.params) {
    let next = m.params;
    given = given.filter((g) => Date.now() - g.at < COMES_BACK);
    // (The first one with this text: when a third change brought back the first text, the second is still to come.)
    const at = given.findIndex((g) => g.code === next.code);
    // Our own change coming back, with newer ones still on their way: those are what the block says now.
    const late = at >= 0 && at < given.length - 1;
    if (at >= 0) given[at].told = true;
    given = at >= 0 ? given.slice(at + 1) : [];
    if (late) next = { ...next, code: shown.code };
    shown = next;
    contextListeners.forEach((fn) => fn(shown));
  }
  if (m.method === 'host.granted' && m.params) {
    allowed = m.params.granted || [];
    grantListeners.forEach((fn) => fn(allowed));
  }
  if (m.method === 'host.bar' && m.params) pressed(m.params);
  if (m.method === 'notes.changed' && m.params) changeListeners.forEach((fn) => fn(m.params.changes || []));
});

/**
 * The app's theme as CSS variables on <html>. theme.colors has more or fewer of them with the version of the app, and each becomes one:
 *   --notes-primary, --notes-primary-container, --notes-accent   what is chosen or can be pressed, a quiet and a bright fill; --notes-on-… is what lies on them.
 *                                     -dark (-hover for the accent) under the pointer, --notes-primary-light the pale one
 *   --notes-background, --notes-surface (-scrolled, -search), --notes-paper, --notes-sheet, --notes-menu   page, bars, cards, dialogs, menus
 *   --notes-text, --notes-text-muted, --notes-divider, --notes-border (of a card), --notes-hover, --notes-error
 *   --notes-snack, --notes-on-snack, --notes-snack-action   the message at the bottom, and its button
 *   --notes-font, --notes-radius, --notes-ease, --notes-short, --notes-medium
 * plus color-scheme, data-theme="light|dark", data-black where the dark theme has a black background (nothing is darker than that), and the text size
 * that the person chose, as the font size of <html>: what is in rem follows. theme.look is what they chose, { accent, tinted, black }. Called for you by
 * connect() and on every change.
 */
export function applyTheme(theme) {
  current = theme;
  const root = document.documentElement;
  const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  for (const [k, v] of Object.entries(theme.colors || {})) root.style.setProperty(`--notes-${kebab(k)}`, v);
  if (theme.font) root.style.setProperty('--notes-font', theme.font);
  if (theme.fontId !== fontId) fontHere = takeFont(theme.fontId);
  // (In percent of the browser's own, which some people have set larger.)
  root.style.fontSize = (theme.textSize || 1) === 1 ? '' : `${Math.round(theme.textSize * 100)}%`;
  if (theme.radius != null) root.style.setProperty('--notes-radius', `${theme.radius}px`);
  const motion = theme.motion || {};
  root.style.setProperty('--notes-ease', motion.ease || 'ease');
  root.style.setProperty('--notes-short', `${motion.reduced ? 0 : motion.short || 200}ms`);
  root.style.setProperty('--notes-medium', `${motion.reduced ? 0 : motion.medium || 300}ms`);
  root.style.colorScheme = theme.mode;
  root.dataset.theme = theme.mode;
  if (theme.mode === 'dark' && theme.look?.black) root.dataset.black = '';
  else delete root.dataset.black;
  themeListeners.forEach((fn) => fn(theme));
}

/** The files of a font that devices don't have (theme.fontId). A frame can't fetch them from the app, so the app hands them over as CSS. No text waits for
 *  that: until then, and where it fails, it is in the next font of the list. */
async function takeFont(id) {
  fontId = id;
  const css = id ? await request('host.font').then((r) => r?.css, () => '') : '';
  if (fontId !== id) return; // (another one was chosen since)
  if (id && !css) fontId = undefined; // (it is asked for again with the next theme)
  if (css || fontStyle) (fontStyle ||= document.head.appendChild(document.createElement('style'))).textContent = css || '';
  if (!css) return;
  document.documentElement.getBoundingClientRect(); // (a browser only looks for it when it draws)
  await document.fonts?.ready;
}

/** Run fn on every theme change (dark mode, for example). Returns a function that stops it. */
export function onTheme(fn) {
  themeListeners.add(fn);
  return () => themeListeners.delete(fn);
}

/** The theme as last applied, or null before connect(). */
export const theme = () => current;

/**
 * What this frame shows. A code block: { code, language, editable }. A side panel or a note menu action:
 * { note: { id, permission, updated_at } }; read its text with notes.get(note.id). A page: {}, or
 * { gallery: id } when it was opened with a link to something in your gallery (/m/<your id>?gallery=<id>): show that one.
 */
export const context = () => shown;

/** Run fn with the context now and every time it changes (the block's code, the note open beside the
 *  panel, a new saved version of it). Returns a function that stops it. */
export function onContext(fn) {
  contextListeners.add(fn);
  fn(shown);
  return () => contextListeners.delete(fn);
}

/**
 * Keep the frame as tall as the page's content. connect() does this for code blocks; a note menu action calls
 * it once it has something to show, which opens it in a dialog. The page must not take its height from the
 * frame (no height: 100% on html or body). Returns a function that stops it.
 */
export function fitHeight() {
  if (fitting) return fitting;
  const root = document.documentElement;
  let last = 0;
  root.style.overflowY = 'hidden';
  const send = () => {
    // (A little less than a pixel over is rounding, not content.)
    const height = Math.ceil(root.getBoundingClientRect().height - 0.1);
    if (!height || height === last) return;
    last = height;
    request('ui.resize', { height }).then(
      // Taller than the app allows here: scroll inside the frame.
      (r) => height === last && (root.style.overflowY = r?.height && r.height < height ? 'auto' : 'hidden'),
      () => {},
    );
  };
  const watch = new ResizeObserver(send);
  watch.observe(root);
  send();
  fitting = () => {
    watch.disconnect();
    root.style.overflowY = '';
    fitting = null;
  };
  return fitting;
}

/**
 * Say hello to the app. Resolves with { hostApi, module: { id, name, version }, slot: { type, title,
 * language? }, context, theme, language, granted, optional, features }: language is the app's ('en', 'ja', 'zh-Hans', ...),
 * and name what your module is called in it; title stays as it is in your module.json;
 * granted lists the permissions the person agreed to (see `permissions` for the optional ones), and features the app's own features they have on
 * ('reminders', 'tasks', ...). The app shows your page once this is called, so call it as soon
 * as your page can draw something.
 *
 * In a code block the frame then follows your page's height; draw first (onContext runs at once), or the
 * block opens empty. A note menu action stays out of sight: just do the work and call ui.close(), or draw
 * something and call fitHeight() to open it in a dialog.
 */
export async function connect() {
  const hello = await request('host.hello', {}, 15_000);
  if (hello.theme) applyTheme(hello.theme);
  shown = hello.context || {};
  bye = hello.bye;
  allowed = hello.granted || [];
  optional = hello.optional || [];
  if (hello.bar) {
    if (!bar.here) {
      document.addEventListener('scroll', () => barLook && isScrolled() !== barLook.scrolled && sendBar(), { capture: true, passive: true });
      for (const type of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(type, used, true);
    }
    document.documentElement.dataset.appBar = '';
    // (The app starts afresh when a page says hello.)
    barLook = null;
    barHeard = [];
    barSeen = 0;
    if (barGiven) sendBar();
  }
  const type = hello.slot?.type;
  // After the caller's own first drawing, which runs when this promise resolves. (A font on its way is waited for, for a moment: in another one the block is
  // not as tall, and what is under it in the note would move twice.)
  if (type === 'codeblock') {
    setTimeout(async () => {
      if (fontId) await Promise.race([fontHere, new Promise((r) => setTimeout(r, FONT_WAIT))]);
      fitHeight();
    });
  }
  // Escape closes panels and dialogs like the app's own, unless the page used the key, or it dropped a word being typed
  // with an input method (Japanese, Chinese; Safari marks that only by the key code).
  if (type === 'panel' || type === 'note_action') {
    window.addEventListener('keydown', (e) => e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && e.keyCode !== 229 && !e.repeat && ui.close());
  }
  if (type === 'note_action') {
    for (const when of ['focus', 'keydown']) window.addEventListener(when, begin);
    // (Only until something in the page is pressed: whoever selects words in it to copy them would lose them with Ctrl+C.)
    window.addEventListener('pointerdown', () => ['focus', 'keydown'].forEach((when) => window.removeEventListener(when, begin)), { capture: true, once: true });
  }
  return hello;
}
/** In the dialog of a menu action the element with `data-focus` has the focus from the start. (The page can't give it that by itself: browsers refuse until the
 *  app shows the page, and Safari until a key is pressed in it. That key still goes to the field.) */
function begin({ key }) {
  const on = document.activeElement;
  if (key === 'Tab' || key === 'Escape' || (on && on !== document.body)) return;
  [...document.querySelectorAll('[data-focus]')].at(-1)?.focus({ preventScroll: true });
}

/**
 * What the person allows. They are asked for all that is in "permissions" of your module.json when they open it. What only a part of it
 * needs goes in "optionalPermissions": your module runs without, and asks for it when somebody wants that part.
 */
export const permissions = {
  /** (name) -> whether it is allowed now, 'notes.read' say. Known after connect(). */
  has: (name) => allowed.includes(name),
  /** (name) -> whether ask() can bring it: it is optional, isn't allowed yet, and the app isn't too old to ask. Show what needs it only
   *  when it is this or allowed already. */
  canAsk: (name) => optional.includes(name) && !allowed.includes(name),
  /**
   * (...names) -> true when all of them are allowed now. The app asks in a window of its own, one for all that is missing, and says there what they
   * mean: say on your page what it is good for, before. Only right after a click or a key press ("no_click"). When all are allowed already
   * nobody is asked. Rejects with code "not_declared" when your module.json doesn't list it, "busy" while a window that you opened is there, or
   * "unknown_method" where the app is older.
   */
  ask: async (...names) => names.every(permissions.has) || (await inWindow('permissions.ask', { names })).granted,
  /** Run fn(names) with all that is allowed when that changed while your page is open: also when something was taken back, in Settings.
   *  Returns a function that stops it. */
  onChange: (fn) => {
    grantListeners.add(fn);
    return () => grantListeners.delete(fn);
  },
};

export const notes = {
  /** { query?, label?, nested?, archived? (false; null for all), templates?, limit? (20, up to 200), offset? } ->
   *  { notes, total }. templates: also the person's note templates (`note.template` says which ones they are).
   *  nested: also notes with a label under this one ("Board" finds "Board/Done"). Notes come with an excerpt, not
   *  their whole text, and with what a list shows of them: tasks ({ done, total } checklist items, or null), due (the
   *  earliest date of an open item, "2026-12-30"), reminder_at (null while Reminders is off) and image (the address of
   *  the first picture). Locked notes have no title. */
  list: (params = {}) => request('notes.list', params),
  /** id -> the note with its content. */
  get: (id) => request('notes.get', { id }).then((r) => r.note),
  /** { title?, content?, tags?, color?, pinned?, reminder_at? } -> the new note. */
  create: (fields = {}) => request('notes.create', fields).then((r) => r.note),
  /** (id, { title?, content?, tags?, color?, pinned?, archived?, reminder_at? }, { updatedAt? }) -> the note. With
   *  updatedAt, a note changed since rejects with code "conflict" (err.data.note is the note now). Notes shared to
   *  view only take everything but title and content: how a note is organised is each person's own. */
  update: (id, fields, { updatedAt } = {}) =>
    request('notes.update', { id, ...fields, ...(updatedAt ? { updated_at: updatedAt } : {}) }).then((r) => r.note),
  /** (note, (note) => fields) -> the note. Like update, for changes worked out from the note itself (its labels
   *  plus one, say): when the note changed since, the function runs again on the note as it is now. The open
   *  note changes whenever the person types, so prefer this in side panels and menu actions. Return null from
   *  the function to leave the note alone. */
  change: async (note, edit) => {
    for (let tries = 0; ; tries++) {
      const fields = edit(note);
      if (!fields) return note;
      try {
        return await notes.update(note.id, fields, { updatedAt: note.updated_at });
      } catch (e) {
        if (e.code !== 'conflict' || !e.data.note || tries === 3) throw e;
        note = e.data.note;
      }
    }
  },
  /** (ids, { add_labels?, remove_labels?, color?, pinned?, archived?, reminder_at? }) -> { notes, failed: [{ id, code }] }.
   *  Organise up to 200 notes in one go, which counts as one change. Labels are added and removed rather than
   *  replaced, so this never undoes what was changed elsewhere; also good for a single note. */
  updateMany: (ids, fields) => request('notes.updateMany', { ids, ...fields }),
  /** Run fn([{ id, type: 'created' | 'updated' | 'deleted', updated_at }]) while this page is open, whenever
   *  notes the person can see changed: here, on another device, by someone they share with or by an AI app. Your
   *  own changes come back too; compare updated_at to skip them (not for `shared` notes: the person's own labels,
   *  colour and reminder on someone else's note change without it). "deleted" means moved to the trash or no longer
   *  shared, "created" also taken out of the trash or newly shared. It says which notes, not what is in them
   *  (that takes notes.read). Needs the "events" permission. Returns a function that stops it. */
  onChange: (fn) => {
    changeListeners.add(fn);
    return () => changeListeners.delete(fn);
  },
};

/**
 * Small JSON values your module keeps on the server for this person, the same on all their devices: up to 1 MB in
 * all. Only your module sees them. Needs the "storage" permission. The last write wins, so give things that change
 * on their own a key of their own, or say with `updatedAt` what you are writing over. Rejects with code "storage_full" when
 * a value doesn't fit.
 */
export const storage = {
  /** (key, fallback = null) -> the value, or the fallback when nothing is kept under this key. */
  get: (key, fallback = null) => request('storage.get', { key }).then((r) => (r.updated_at ? r.value : fallback)),
  /** (key) -> { value, updated_at }: also when it was kept. Both are null when nothing is. */
  entry: (key) => request('storage.get', { key }),
  /**
   * (key, value, { updatedAt? }) -> { updated_at, used, limit } (bytes). With updatedAt, the updated_at of what you read (null
   * for nothing), it isn't written over what another device kept there since: that rejects with code "conflict", and
   * err.data has the value and updated_at of now, to put together with yours and try again.
   */
  set: (key, value, { updatedAt } = {}) => request('storage.set', { key, value, ...(updatedAt !== undefined && { updated_at: updatedAt }) }),
  /** (key) -> true if something was deleted. */
  delete: (key) => request('storage.delete', { key }).then((r) => r.deleted),
  /** (prefix = '') -> { items: [{ key, size, updated_at }], used, limit } */
  list: (prefix = '') => request('storage.list', { prefix }),
};

/** Pictures for the person's files. Needs the "uploads" permission. */
export const uploads = {
  /**
   * (file, { name?, id? }) -> { id, url, width, height, size, mime_type }. A PNG, JPEG, WebP or GIF picture, as a Blob or what a file
   * field gave you. It becomes one of the person's files, like the pictures in their notes, and counts towards their storage;
   * a big photo is made smaller first, unless they turned that off. Keep the url with `storage` or put it in a note: a file
   * that nothing uses is deleted after a while. With ?w=320 or ?w=960 the url gives a small copy. Rejects with code
   * "not_a_picture", "too_big", "quota_full" (no room left in the person's storage), or "unknown_method" where the app is older.
   *
   * The app goes on with it when the person leaves your page meanwhile. Give it an `id` (a word of your own, up to 64 letters)
   * and keep that in a pagehide listener: again(id) gives you the answer when the page is opened again.
   */
  add: (file, { name = file?.name, id } = {}) => request('uploads.add', { file, name, id }, 600_000),
  /** (id) -> what add() gives, for an upload that was on its way when your page was left. Rejects with code "gone" when the app doesn't
   *  know it: it was closed or reloaded meanwhile, or this is another device. */
  again: (id) => request('uploads.again', { id }, 600_000),
};

/** Modules that your module made. Needs the "packages" permission, and a page ("page" slot). */
export const packages = {
  /**
   * (zip, { name? }) -> { saved, installed, asked }. Offer a module package, as a Blob of up to 10 MB; name is what its file is called when
   * it is saved ("water-1.3.0.zip"). You can't save or install it: the app opens a window that says what the server found in the
   * zip, and there the person saves it, installs it if they are an admin, or asks an admin for it if they aren't. The answer comes once they
   * close that window: saved is true when they saved the zip, installed the version that they installed, or null, and asked the version that
   * they asked for, or null (an older app leaves it out). What is wrong with a package is said in the window too. Only right after a click or a key press ("no_click"). Rejects with code "not_here" in anything but a page,
   * "busy" while the window is open, "consent_needed" when the person took the permission back, or "unknown_method" where the app
   * is older: let people save the zip in another way then.
   */
  offer: (file, { name = file?.name } = {}) => inWindow('packages.offer', { file, name }),
  /**
   * -> [{ id, name, version, state, answer, asked_at, decided_at }]: what the person asked an admin to install through your module, the newest
   * first. state is 'waiting', 'installed' or 'declined', and answer what the admin wrote, which may be ''. Look when your page opens or is
   * looked at again, not on a timer. Rejects with "unknown_method" where the app is older: show nothing of it then.
   */
  asked: () => request('packages.asked').then((r) => r.asked),
};

/**
 * What people on this server share in your module, for others who use it to take a copy of: a board, a deck, a design. Needs the "gallery"
 * permission. Only your module sees it. An item is { id, kind, title, description, languages, card, author, mine, takes, revision, size,
 * made_with, created_at, updated_at }, and its content once you get() it: kind is a word of yours, card and content are JSON of yours that
 * nobody else looks into (up to 6 KB and 300 KB), languages starts with that of the title, title_localized and description_localized have
 * them in others, author is a name, mine says that the person shared it, takes how many took a copy, and made_with the version of your
 * module that it was shared with. hidden: an admin hid it, and only who shared it still sees it in `mine`.
 * All of it rejects with "gone" when it isn't shared any more, and with "unknown_method" where the app is older.
 */
export const gallery = {
  /** { kind?, query?, mine? (false), sort? ('popular', or 'new'), limit? (24, up to 60), offset? } -> { items, total }, without their
   *  content. query: words in titles and descriptions, in any language. */
  list: (query = {}) => request('gallery.list', query),
  /** id -> the item with its content. It was made by somebody else, perhaps with another version of your module: check it before you use it. */
  get: (id) => request('gallery.get', { id }).then((r) => r.item),
  /** id -> how many took it. Call it once the person has their copy; what is theirs isn't counted. */
  take: (id) => request('gallery.take', { id }).then((r) => r.takes),
  /** id -> true. Takes one of the person's own out of the gallery. Ask them first. What others made from it stays with them. Only right
   *  after a click or a key press ("no_click"). */
  remove: (id) => request('gallery.remove', { id }).then((r) => r.removed),
  /**
   * { id?, key?, kind, title, title_localized?, description, description_localized?, languages, card?, content } -> { id, revision }, or null when the
   * person changed their mind. The app asks them in a window of its own, where they can change the title and the description, and says who will
   * see it: nothing is shared without that. With the id of one of their own it takes the place of that one, and its revision goes up. Who took
   * a copy before keeps it: keep { id, revision } with the copy, and you can say that there is a newer one. key: your own name for it, as 'deck-12'.
   * What the person shared under the same one is never there twice, also when they went away before you had the id. Only a page can share
   * ("not_here"), and only right after a click or a key press ("no_click"). "busy" while a window that you opened is there, "too_big" when content or card are
   * over their limits. What is wrong with it otherwise is said in the window.
   */
  share: (what) => inWindow('gallery.share', what),
  /** { id, title } -> whether the person told the admins what is wrong with it, in a window of the app. As for share(). */
  report: ({ id, title }) => inWindow('gallery.report', { id, title }),
};

export const labels = {
  /** -> [{ name, count }] */
  list: () => request('labels.list').then((r) => r.labels),
  /** Rename a label on all the person's notes, with the labels under it. -> how many notes changed. Needs notes.write. */
  rename: (from, to) => request('labels.rename', { from, to }).then((r) => r.changed),
};

// ---- The app bar -----------------------------------------------------------------------------------------------------

let barGiven = null; // what bar.set() was given last
let barLook = null; // what the app was told of it
let barRev = 0;
let barHeard = []; // the last texts that came from the search, { text, n }
let barSeen = 0; // the number of the last one that bar.set() gave back
const barRuns = new Map(); // rev -> what each part of the bar does, by its name. The last few: a press may still be on its way.
const covers = []; // what lies over the page, { look, onPress }, the one on top last
let usedAt = 0; // when the page was pressed or typed in last: the app can't see that, and its back button needs it
let wentBack = false; // the back button was pressed, and the page not used since

function used({ type, pointerType, key }) {
  // (What browsers count: a finger that goes down may only scroll.)
  if (key === 'Escape' || (type === 'pointerdown' && pointerType !== 'mouse')) return;
  usedAt = Date.now();
  if (!wentBack) return;
  wentBack = false;
  sendBar(true);
}

const isScrolled = () => (barGiven.scroller || document.scrollingElement).scrollTop > 4;

function sendBar(anyway) {
  const { title, subtitle, depth, back, menu, menuLabel, search, actions, progress } = barGiven;
  const runs = new Map([['back', back], ['search', search?.onInput]]);
  const items = (list, name) =>
    list?.filter(Boolean).map(({ onPick, ...item }, i) => {
      runs.set(`${name}/${i}`, onPick);
      return item;
    });
  const look = {
    title,
    subtitle,
    depth,
    menu: items(menu, 'menu'),
    menuLabel,
    search: search ? { value: search.value || '', placeholder: search.placeholder, seen: barSeen } : undefined,
    actions: actions?.filter(Boolean).map(({ onPress, menu: list, ...action }) => {
      runs.set(`action/${action.id}`, onPress);
      return { ...action, menu: items(list, `action/${action.id}`) };
    }),
    progress,
    scrolled: isScrolled(),
    ...(covers.length && { cover: covers.some((c) => c.look === 'dim') ? 'dim' : 'clear', covers: covers.length }),
  };
  if (anyway || JSON.stringify(look) !== JSON.stringify(barLook)) {
    barLook = look;
    barRuns.delete(++barRev - 20);
    request('bar.set', { rev: barRev, usedAt, ...look }).catch((e) => console.warn(e.message));
  }
  barRuns.set(barRev, runs);
}

function pressed({ rev, id, value }) {
  if (id === 'back') wentBack = true;
  // What lies over the page goes first, also for the back button.
  if (id === 'cover' || (id === 'back' && covers.length)) return covers.at(-1)?.onPress?.();
  // (What a menu or a button does is what it did when it was pressed. The way back is from where the page is now.)
  const run = barRuns.get(id.includes('/') ? rev : barRev)?.get(id);
  if (id === 'search') barHeard = [...barHeard.slice(-99), value];
  return run?.(value?.text);
}

/**
 * The app bar, for a page ("page" slot): put your title, search and buttons there instead of in a bar of your own under it.
 * The app draws them in its own look, as they fit on a phone, a tablet or a computer. An older app has no bar for modules:
 * `bar.here` is false then, and all of this does nothing, so keep a bar in your page for that. (`<html data-app-bar>` says
 * the same to your CSS.) Known after connect().
 */
export const bar = {
  get here() {
    return 'appBar' in document.documentElement.dataset;
  },
  /**
   * What is in the bar. Call it whenever something of it changes, with all of it; when nothing did, nothing is sent.
   *   title       what is on screen, like the name of the board (your module's name without it). subtitle: a line under it.
   *   depth       0 for your first page, 1 for one that was opened from there, and so on. From 1 on the bar has a back arrow, and
   *               the back button of a phone or a browser does the same: back() must go one page back, or ask first (cover).
   *   menu        items of a menu that opens from the title; menuLabel: its name for screen readers.
   *   search      { value, placeholder, onInput(text) }: a search field. value is what is typed there now: keep what onInput
   *               gives you, and give it back. The field keeps what is typed until you do, also when you call bar.set()
   *               with the value from before. Another value than those, like '', takes its place.
   *   actions     buttons, the most important first (at most 6; what has no room goes into a menu):
   *               { id, icon, label, onPress, menu?, badge?, on?, disabled?, stay? }. icon is the outline of a 24 x 24 icon, the
   *               `d` of an SVG path; badge a number or a few letters on it; on: it is switched on. Afterwards the
   *               keyboard is on your page, or still on the button with `stay` (one that is pressed again and again).
   *   progress    0 to 1: a thin line along the bottom.
   *   scroller    the element that scrolls your page, when it isn't the page itself: the bar has another colour above
   *               what is scrolled.
   * An item of a menu: { label, onPick, icon?, hint?, checked?, danger?, disabled?, stay? } (stay: the menu stays open), or
   * { heading }, or { divider: true }. Buttons and items that are null or false are left out.
   * All these functions run on a message, not on a click in your page: what a browser allows only after a click (choosing a
   * file) needs a button in your page, in a dialog that you open from onPress, say.
   */
  set: (what) => {
    if (!bar.here) return;
    // Which of the texts from the search is this the answer to? With the one from before, the page is still waiting for
    // something, and with one that never came from there it has the last word.
    const value = what.search?.value || '';
    const heard = barHeard.findLast((h) => h.text === value) || (value !== (barGiven?.search?.value || '') && barHeard.at(-1));
    if (heard) barSeen = Math.max(barSeen, heard.n);
    barGiven = what;
    sendBar();
  },
  /** Put the cursor in the search (for a key like "/" in your page). */
  search: () => (bar.here ? request('bar.search').catch(() => {}) : undefined),
  /**
   * Your page shows a menu or a dialog: call this, or the bar above it can still be used. look: 'dim' (the app darkens the
   * bar like your backdrop, rgba(0, 0, 0, 0.4)) or 'clear'. onPress runs when the bar or the back button is pressed: close it
   * there. Returns a function that ends it.
   */
  cover: (look, onPress) => {
    const mine = { look, onPress };
    const tell = () => {
      if (!bar.here) return;
      barGiven ??= {}; // (a page that is happy with its name in the bar)
      sendBar();
    };
    covers.push(mine);
    tell();
    return () => {
      const at = covers.indexOf(mine);
      if (at < 0) return;
      covers.splice(at, 1);
      tell();
    };
  },
};

/** The code block this frame draws ("codeblock" slot). */
export const block = {
  /**
   * Give the block a new text, as if the person had typed it: it is saved with the note, and Undo in the editor takes
   * it back. Works while context().editable is true (a note open for editing, and notes.write). onContext then runs
   * with the new code. Rejects with code "conflict" when the text changed meanwhile, and onContext has the newer text (now
   * or in a moment): make the change again on that, or what the person typed is lost.
   */
  update: async (code) => {
    const was = shown.code;
    if (code === was) return;
    shown = { ...shown, code };
    const mine = { code, at: Date.now() };
    given.push(mine);
    try {
      await request('block.update', { code, was });
    } catch (e) {
      given = given.filter((g) => g !== mine);
      // (Not when the app says the same by now: then someone else made this very change.)
      if (shown.code === code && !mine.told) shown = { ...shown, code: was };
      throw e;
    }
  },
  /**
   * Tell the app what the person is typing in the block that isn't in its text yet ('' once it is), and the text the block
   * would have with that in it. Your page can go away while they type: the app then gives the block that text when they left
   * the note, or gives them their words back when the block is gone. An older app does nothing with it.
   */
  draft: (text, code) => request('block.draft', { text, ...(code == null ? {} : { code, was: shown.code }) }).catch(() => {}),
};

export const ui = {
  /** A short message at the bottom of the app. */
  toast: (message) => request('ui.toast', { message }),
  /** Scroll the app so that this element of your page can be seen, or the part between two heights ({ top, bottom }, in
   *  pixels from the top of the frame). In a frame that is as tall as its page (a code block) Safari can't do that
   *  with scrollIntoView(). Only right after a click or a key press. An older app does nothing. */
  reveal: (what) => {
    const { top, bottom } = what.getBoundingClientRect?.() || what;
    return request('ui.reveal', { top, bottom }).catch(() => {});
  },
  /** Open a note in the app. */
  openNote: (id) => request('ui.openNote', { id }),
  /** Go to a page of the app, like /settings. */
  navigate: (to) => request('ui.navigate', { to }),
  /** (blob, name) -> { saved, shared }. Hand the person a PNG, JPEG or WebP picture that your page made: it is saved to their
   *  device, or on a phone they choose where it goes (shared: to their photos, or to a chat). saved is false when they chose
   *  nothing. Only right after a click or a key press. */
  saveFile: (file, name) => request('ui.saveFile', { file, name }, 600_000),
  /** Close this side panel, or finish this note menu action. */
  close: () => request('ui.close'),
};
