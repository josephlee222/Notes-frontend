// A made-up server for the preview: a few notes, labels and what the module keeps, as the real one answers (app/modules/custom/rpc.py and storage.py in
// the backend). It lives in this browser's localStorage. It also stands in for the parts of the app that know its own notes (see preview.mjs).
import { SAMPLES } from './samples.js';

const KEY = 'module-preview';
const now = () => new Date().toISOString().replace('Z', '000Z');
const fresh = () => ({
  storage: {},
  notes: SAMPLES.map((n, i) => {
    const at = new Date(Date.now() - (i + 1) * 5 * 3600_000).toISOString().replace('Z', '000Z');
    return { id: `sample-${i + 1}`, title: '', content: '', tags: [], color: 'default', pinned: false, archived: false, reminder_at: null, permission: 'owner', locked: false, template: false, created_at: at, updated_at: at, edited_at: at, ...n };
  }),
});
let data;
try {
  data = JSON.parse(localStorage.getItem(KEY)) || fresh();
} catch {
  data = fresh();
}
const keep = () => localStorage.setItem(KEY, JSON.stringify(data));
/** Everything as it was at first. */
export function startAfresh() {
  data = fresh();
  keep();
}

const watchers = new Set();
const listeners = new Set();
let heard = [];
/** Tell the module (events) and the page a moment later, as it goes with a server. */
function tell(type, notes) {
  keep();
  heard.push(...notes.map((n) => ({ id: n.id, type, updated_at: n.updated_at })));
  setTimeout(() => {
    const changes = heard;
    heard = [];
    if (!changes.length) return;
    watchers.forEach((fn) => fn(changes));
    listeners.forEach((fn) => fn());
  }, 150);
}

class RefusedError extends Error {
  constructor(message, code, more = {}) {
    super(message);
    this.code = code;
    this.data = more;
  }
}
const isBelow = (tag, label, nested) => tag.toLowerCase() === label.toLowerCase() || (nested && tag.toLowerCase().startsWith(`${label.toLowerCase()}/`));
const plain = (text) => text.replace(/^\s*[-*] \[[ x]\].*$/gm, '').replace(/```[\s\S]*?```/g, '').replace(/[#*_>`]|!\[.*?\]\(.*?\)/g, '').replace(/\s+/g, ' ').trim();

/** A note as modules see it. */
function view(n, full) {
  const { content, ...out } = { ...n, shared: n.permission !== 'owner' };
  if (n.locked) return { ...out, title: null, reminder_at: undefined };
  const items = [...content.matchAll(/^\s*[-*] \[([ x])\] (.*)$/gm)];
  const open = items.filter((i) => i[1] === ' ');
  const due = open.map((i) => /📅 (\d{4}-\d\d-\d\d)/.exec(i[2])?.[1]).filter(Boolean);
  out.tasks = items.length ? { done: items.length - open.length, total: items.length } : null;
  out.due = due.sort()[0] || null;
  if (full) return { ...out, content };
  return { ...out, excerpt: plain(content).slice(0, 200), image: /!\[.*?\]\((\S+?)\)/.exec(content)?.[1] || null };
}
const noteOf = (id) => {
  const note = data.notes.find((n) => n.id === id);
  if (!note) throw new RefusedError('Note not found', 'http_404');
  if (note.locked) throw new RefusedError("This note is locked; modules can't open it", 'locked');
  return note;
};
function put(note, fields) {
  for (const k of ['title', 'content', 'tags', 'color', 'pinned', 'archived', 'reminder_at']) if (k in fields) note[k] = fields[k];
  note.updated_at = now();
  if ('title' in fields || 'content' in fields) note.edited_at = note.updated_at;
}

const METHODS = {
  'notes.list'({ query = '', label, nested = false, archived = false, templates = false, limit = 20, offset = 0 }) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const found = data.notes
      .filter((n) => (archived == null || n.archived === archived) && (templates || !n.template))
      .filter((n) => !label || n.tags.some((tag) => isBelow(tag, label, nested)))
      .filter((n) => words.every((w) => `${n.title} ${n.locked ? '' : n.content}`.toLowerCase().includes(w)))
      .sort((a, b) => b.pinned - a.pinned || (a.edited_at < b.edited_at ? 1 : -1));
    return { notes: found.slice(offset, offset + limit).map((n) => view(n)), total: found.length };
  },
  'notes.get': ({ id }) => ({ note: view(noteOf(id), true) }),
  'notes.create'(fields) {
    const at = now();
    const note = { ...fresh().notes[0], id: crypto.randomUUID(), title: '', content: '', tags: [], color: 'default', pinned: false, created_at: at };
    put(note, { ...fields, archived: false });
    data.notes.push(note);
    tell('created', [note]);
    return { note: view(note, true) };
  },
  'notes.update'({ id, updated_at, ...fields }) {
    const note = noteOf(id);
    if (note.permission === 'view' && ('title' in fields || 'content' in fields)) throw new RefusedError('You can only view this note', 'read_only');
    if (updated_at && updated_at !== note.updated_at) throw new RefusedError('The note changed since you read it', 'conflict', { note: view(note, true) });
    put(note, fields);
    tell('updated', [note]);
    return { note: view(note, true) };
  },
  'notes.updateMany'({ ids, add_labels = [], remove_labels = [], ...fields }) {
    const all = ids.map((id) => data.notes.find((n) => n.id === id) || { id });
    const fine = all.filter((n) => n.tags && !n.locked);
    for (const n of fine) put(n, { ...fields, tags: [...new Set([...n.tags.filter((tag) => !remove_labels.includes(tag)), ...add_labels])] });
    tell('updated', fine);
    return { notes: fine.map((n) => view(n)), failed: all.filter((n) => !fine.includes(n)).map((n) => ({ id: n.id, code: n.locked ? 'locked' : 'not_found' })) };
  },
  'labels.list'() {
    const count = new Map();
    for (const n of data.notes) for (const tag of n.tags) count.set(tag, (count.get(tag) || 0) + 1);
    return { labels: [...count].map(([name, n]) => ({ name, count: n })).sort((a, b) => a.name.localeCompare(b.name)) };
  },
  'labels.rename'({ from, to }) {
    const changed = data.notes.filter((n) => n.tags.some((tag) => isBelow(tag, from, true)));
    for (const n of changed) put(n, { tags: n.tags.map((tag) => (isBelow(tag, from, true) ? to + tag.slice(from.length) : tag)) });
    tell('updated', changed);
    return { changed: changed.length };
  },
  'storage.get': ({ key }) => ({ value: data.storage[key]?.value ?? null, updated_at: data.storage[key]?.updated_at ?? null }),
  'storage.set'({ key, value, updated_at }) {
    const was = data.storage[key];
    if (updated_at !== undefined && updated_at !== (was?.updated_at ?? null)) throw new RefusedError('Something else was kept here since you read it', 'conflict', { value: was?.value ?? null, updated_at: was?.updated_at ?? null });
    data.storage[key] = { value, updated_at: now() };
    keep();
    return { updated_at: data.storage[key].updated_at, used: JSON.stringify(data.storage).length, limit: 2 ** 20 };
  },
  'storage.delete'({ key }) {
    const deleted = key in data.storage;
    delete data.storage[key];
    keep();
    return { deleted };
  },
  'storage.list': ({ prefix = '' }) => ({
    items: Object.entries(data.storage)
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, { value, updated_at }]) => ({ key, size: JSON.stringify(value).length, updated_at })),
    used: JSON.stringify(data.storage).length,
    limit: 2 ** 20,
  }),
};

/** One call of the module's, after a moment. `preview.fail` in the console ('rate_limited', say) makes the next ones fail. */
export async function call(id, method, params) {
  await new Promise((done) => setTimeout(done, window.preview?.slow ?? 40));
  const { fail } = window.preview || {};
  if (fail) throw new RefusedError(`The preview was told to fail: ${fail}`, fail);
  return { result: structuredClone(METHODS[method](params)) };
}
/** A picture of the module's, kept by preview.mjs as long as that runs. */
export async function upload(id, file) {
  const { url } = await (await fetch('/uploads/', { method: 'POST', body: file, headers: { 'Content-Type': file.type } })).json();
  const picture = await createImageBitmap(file).catch(() => null);
  return { result: { id: url.split('/').pop(), url, width: picture?.width, height: picture?.height, size: file.size, mime_type: file.type } };
}
export const allNotes = () => data.notes;
/** Change a note as if it happened on another device. */
export const changeNote = (id, fields) => METHODS['notes.update']({ id, ...fields });

// src/noteEvents.js
export const watchNotes = (fn) => {
  watchers.add(fn);
  return () => watchers.delete(fn);
};
// src/db.js
export const getNote = async (id) => structuredClone(data.notes.find((n) => n.id === id));
export const getMeta = async () => null;
export const setMeta = getMeta;
// src/sync.js
export const onNotesChanged = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const onServerChanges = onNotesChanged;
export const scheduleSync = () => {};
export const sync = async () => {};
export const keepCopy = getMeta;
export const subscribeSync = () => () => {};
// src/notes.js
export const listNotes = async () => [];
export const listNow = async () => [];
export const listTemplates = listNotes;
export const listTrash = listNotes;
export const updateNote = getMeta;
export const writable = () => false;
// src/live.js
export const sendLive = async () => {};
