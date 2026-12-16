// Notes module SDK, host API 1. Copy this file into your module (scripts/pack.mjs does it for you) and
// import it from your page:
//
//   import { connect, notes, labels, ui, onTheme } from './notes-sdk.js';
//   const { theme, granted } = await connect();   // applies the app's theme as CSS variables
//   const { notes: list } = await notes.list({ label: 'Board/To do' });
//
// Your page runs in a sandboxed frame without an origin of its own: no cookies, localStorage or
// IndexedDB, and only the hosts your module.json lists under "network". Everything that touches the
// person's notes goes through the app, which checks the permissions they agreed to.
const host = window.parent;
const pending = new Map();
const themeListeners = new Set();
let nextId = 1;
let current = null;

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
 * Say hello to the app. Resolves with { hostApi, module: { id, name, version }, theme, granted }:
 * granted lists the permissions the person agreed to. The app shows your page once this is called, so
 * call it as soon as your page can draw something.
 */
export async function connect() {
  const hello = await request('host.hello', {}, 15_000);
  if (hello.theme) applyTheme(hello.theme);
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
};
