// Notes module SDK, host API 1. Copy this file into your module (scripts/pack.mjs does it for you) and
// import it from your page:
//
//   import { connect, notes, labels, storage, ui, onContext, onTheme } from './notes-sdk.js';
//   const { slot, context } = await connect();   // applies the app's theme as CSS variables
//   const { notes: list } = await notes.list({ label: 'Board/To do' });
//
// Your page runs in a sandboxed frame without an origin of its own: no cookies, localStorage or
// IndexedDB (use `storage` below), and only the hosts your module.json lists under "network". Everything that
// touches the person's notes goes through the app, which checks the permissions they agreed to.
const host = window.parent;
const pending = new Map();
const themeListeners = new Set();
const contextListeners = new Set();
const changeListeners = new Set();
let nextId = 1;
let current = null;
let shown = {};
let fitting = null;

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
    post({ id, method, params });
  });
}

window.addEventListener('message', (e) => {
  if (e.source !== host) return; // only the app may talk to the module
  const m = e.data;
  if (!m || m.jsonrpc !== '2.0') return;
  if (m.id != null && !m.method) {
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    clearTimeout(p.timer);
    if (m.error) p.reject(new NotesError(m.error.message || 'Request failed', m.error.data?.code || String(m.error.code), m.error.data));
    else p.resolve(m.result);
    return;
  }
  if (m.method === 'host.theme' && m.params) applyTheme(m.params);
  if (m.method === 'host.context' && m.params) {
    shown = m.params;
    contextListeners.forEach((fn) => fn(shown));
  }
  if (m.method === 'notes.changed' && m.params) changeListeners.forEach((fn) => fn(m.params.changes || []));
});

/**
 * The app's theme as CSS variables on <html>: --notes-primary, --notes-on-primary, --notes-accent,
 * --notes-background, --notes-surface, --notes-paper, --notes-text, --notes-text-muted, --notes-divider,
 * --notes-hover, --notes-error, --notes-font, --notes-radius, --notes-ease, --notes-short, --notes-medium;
 * plus color-scheme and data-theme="light|dark". Called for you by connect() and on every change.
 */
export function applyTheme(theme) {
  current = theme;
  const root = document.documentElement;
  const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  for (const [k, v] of Object.entries(theme.colors || {})) root.style.setProperty(`--notes-${kebab(k)}`, v);
  if (theme.font) root.style.setProperty('--notes-font', theme.font);
  if (theme.radius != null) root.style.setProperty('--notes-radius', `${theme.radius}px`);
  const motion = theme.motion || {};
  root.style.setProperty('--notes-ease', motion.ease || 'ease');
  root.style.setProperty('--notes-short', `${motion.reduced ? 0 : motion.short || 200}ms`);
  root.style.setProperty('--notes-medium', `${motion.reduced ? 0 : motion.medium || 300}ms`);
  root.style.colorScheme = theme.mode;
  root.dataset.theme = theme.mode;
  themeListeners.forEach((fn) => fn(theme));
}

/** Run fn on every theme change (dark mode, for example). Returns a function that stops it. */
export function onTheme(fn) {
  themeListeners.add(fn);
  return () => themeListeners.delete(fn);
}

/** The theme as last applied, or null before connect(). */
export const theme = () => current;

/**
 * What this frame shows. A code block: { code, language }. A side panel or a note menu action:
 * { note: { id, permission, updated_at } }; read its text with notes.get(note.id). A page: {}.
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
 * language? }, context, theme, language, granted }: language is the app's ('en', 'ja', 'zh-Hans', ...), granted
 * lists the permissions the person agreed to. The app shows your page once this is called, so call it as soon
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
  const type = hello.slot?.type;
  // After the caller's own first drawing, which runs when this promise resolves.
  if (type === 'codeblock') setTimeout(fitHeight);
  // Escape closes panels and dialogs like the app's own, unless the page used the key.
  if (type === 'panel' || type === 'note_action') {
    window.addEventListener('keydown', (e) => e.key === 'Escape' && !e.defaultPrevented && ui.close());
  }
  return hello;
}

export const notes = {
  /** { query?, label?, archived? (false; null for all), limit? (20, up to 50), offset? } -> { notes, total }.
   *  Notes come with an excerpt, not their whole text. Locked notes have no title. */
  list: (params = {}) => request('notes.list', params),
  /** id -> the note with its content. */
  get: (id) => request('notes.get', { id }).then((r) => r.note),
  /** { title?, content?, tags?, color?, pinned? } -> the new note. */
  create: (fields = {}) => request('notes.create', fields).then((r) => r.note),
  /** (id, { title?, content?, tags?, color?, pinned?, archived? }, { updatedAt? }) -> the note. With
   *  updatedAt, a note changed since rejects with code "conflict" (err.data.note is the note now). */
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
  /** Run fn([{ id, type: 'created' | 'updated' | 'deleted', updated_at }]) while this page is open, whenever
   *  notes the person can see changed: here, on another device, by someone they share with or by an AI app. Your
   *  own changes come back too; compare updated_at to skip them. "deleted" means moved to the trash or no longer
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
 * on their own a key of their own. Rejects with code "storage_full" when a value doesn't fit.
 */
export const storage = {
  /** (key, fallback = null) -> the value, or the fallback when nothing is kept under this key. */
  get: (key, fallback = null) => request('storage.get', { key }).then((r) => (r.updated_at ? r.value : fallback)),
  /** (key, value) -> { updated_at, used, limit } (bytes). */
  set: (key, value) => request('storage.set', { key, value }),
  /** (key) -> true if something was deleted. */
  delete: (key) => request('storage.delete', { key }).then((r) => r.deleted),
  /** (prefix = '') -> { items: [{ key, size, updated_at }], used, limit } */
  list: (prefix = '') => request('storage.list', { prefix }),
};

export const labels = {
  /** -> [{ name, count }] */
  list: () => request('labels.list').then((r) => r.labels),
};

export const ui = {
  /** A short message at the bottom of the app. */
  toast: (message) => request('ui.toast', { message }),
  /** Open a note in the app. */
  openNote: (id) => request('ui.openNote', { id }),
  /** Go to a page of the app, like /settings. */
  navigate: (to) => request('ui.navigate', { to }),
  /** Close this side panel, or finish this note menu action. */
  close: () => request('ui.close'),
};
