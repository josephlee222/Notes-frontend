// A made-up server for the preview: a few notes, labels and what the module keeps, as the real one answers (app/modules/custom/rpc.py and storage.py in
// the backend). It lives in this browser's localStorage. It also stands in for the parts of the app that know its own notes (see preview.mjs).
import { SAMPLES } from './samples.js';

const KEY = 'module-preview';
const now = () => new Date().toISOString().replace('Z', '000Z');
const fresh = () => ({
  storage: {}, // module id -> key -> { value, updated_at }
  notes: SAMPLES.map((n, i) => {
    const at = new Date(Date.now() - (i + 1) * 5 * 3600_000).toISOString().replace('Z', '000Z');
    return { id: `sample-${i + 1}`, title: '', content: '', tags: [], color: null, pinned: false, archived: false, reminder_at: null, permission: 'owner', locked: false, template: false, created_at: at, updated_at: at, edited_at: at, ...n };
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
// What it refuses, in its own words.
const wrong = (message) => {
  throw new RefusedError(message, 'http_400');
};
const text = (v, key, most = Infinity) => (v == null || (typeof v === 'string' && v.length <= most) ? v : wrong(`"${key}" must be text${most < Infinity ? ` of up to ${most} characters` : ''}`));
const flag = (v, key) => (typeof v === 'boolean' ? v : wrong(`"${key}" must be true or false`));
const count = (v, key, least, most) => (Number.isInteger(v) && v >= least && v <= most ? v : wrong(`"${key}" must be a whole number from ${least} to ${most}`));
const labels = (v, key) => (Array.isArray(v) && v.every((tag) => typeof tag === 'string') ? v : wrong(`"${key}" must be a list of labels`));
const keyIn = (v, key = 'key') => (typeof v === 'string' && v && v.length <= 128 && !/\p{C}/u.test(v) ? v : wrong(`"${key}" must be text of 1 to 128 characters`));
const time = (v, key) => (text(v, key) ? (Number.isNaN(Date.parse(v)) ? wrong(`Invalid ${key}`) : new Date(v).toISOString().replace('.000Z', 'Z')) : null);
const FIELDS = { title: text, content: text, tags: labels, color: text, pinned: flag, archived: flag, reminder_at: time };
const OWN = ['color', 'pinned', 'archived', 'reminder_at']; // (and the labels: what is each person's own)
const fieldsIn = (params, names = Object.keys(FIELDS)) => Object.fromEntries(names.filter((k) => k in params).map((k) => [k, FIELDS[k](params[k], k)]));
/** Each label once, whatever its capitals. */
const each = (tags) => tags.map((tag) => tag.trim()).filter((tag, i, all) => tag && all.findIndex((other) => other.toLowerCase() === tag.toLowerCase()) === i);

const isBelow = (tag, label, nested) => tag.toLowerCase() === label.toLowerCase() || (nested && tag.toLowerCase().startsWith(`${label.toLowerCase()}/`));
const plain = (content) => content.replace(/^\s*[-*] \[[ x]\].*$|```[\s\S]*?```|!\[.*?\]\(.*?\)|<[^>]+>|^\s*(?:#+|>|[-*]|\d+\.) /gm, '').replace(/\[(.*?)\]\(.*?\)/g, '$1').replace(/[*_`]|~~/g, '').replace(/\s+/g, ' ').trim();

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
function put(note, { tags, ...fields }) {
  const said = ['title', 'content'].filter((k) => k in fields);
  for (const k of said) fields[k] ??= '';
  Object.assign(note, fields, tags && { tags: each(tags) });
  // (How someone organises a note of somebody else's doesn't change that note.)
  if (said.length || note.permission === 'owner') note.updated_at = now();
  if (said.length) note.edited_at = note.updated_at;
}

const LIMIT = 2 ** 20;
const sizeOf = (key, value) => new TextEncoder().encode(key + JSON.stringify(value)).length;
const usedIn = (kept) => Object.entries(kept).reduce((n, [key, { value }]) => n + sizeOf(key, value), 0);

// (kept: what this module keeps.)
const METHODS = {
  'notes.list'({ query, label, nested = false, archived = false, templates = false, limit = 20, offset = 0 }) {
    count(limit, 'limit', 1, 200);
    count(offset, 'offset', 0, 100_000);
    if (archived !== null) flag(archived, 'archived');
    flag(nested, 'nested');
    flag(templates, 'templates');
    text(label, 'label', 255);
    const words = (text(query, 'query', 200) || '').toLowerCase().split(/\s+/).filter(Boolean);
    const found = data.notes
      .filter((n) => (archived == null || n.archived === archived) && (templates || !n.template))
      .filter((n) => !label || n.tags.some((tag) => isBelow(tag, label, nested)))
      .filter((n) => !words.length || (!n.locked && words.every((w) => `${n.title} ${n.content}`.toLowerCase().includes(w))))
      .sort((a, b) => b.pinned - a.pinned || (a.edited_at < b.edited_at ? 1 : -1));
    return { notes: found.slice(offset, offset + limit).map((n) => view(n)), total: found.length };
  },
  'notes.get': ({ id }) => ({ note: view(noteOf(id), true) }),
  'notes.create'(params) {
    const at = now();
    const note = { ...fresh().notes[0], id: crypto.randomUUID(), title: '', content: '', tags: [], created_at: at };
    put(note, { title: '', ...fieldsIn(params), archived: false });
    data.notes.push(note);
    tell('created', [note]);
    return { note: view(note, true) };
  },
  'notes.update'({ id, ...params }) {
    const note = noteOf(id);
    const fields = fieldsIn(params);
    if (note.permission === 'view' && ('title' in fields || 'content' in fields)) throw new RefusedError('You can only view this note', 'read_only');
    if ('updated_at' in params && params.updated_at !== note.updated_at) throw new RefusedError('The note changed since you read it', 'conflict', { note: view(note, true) });
    if (!Object.keys(fields).length) wrong(`Send at least one of: ${Object.keys(FIELDS).join(', ')}`);
    put(note, fields);
    tell('updated', [note]);
    return { note: view(note, true) };
  },
  'notes.updateMany'({ ids, add_labels = [], remove_labels = [], ...params }) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every((id) => id && typeof id === 'string')) wrong('"ids" must be a list of 1 to 200 note ids');
    if ('title' in params || 'content' in params || 'tags' in params) wrong('notes.updateMany changes how notes are organised: use add_labels and remove_labels for labels, and notes.update for text');
    const fields = fieldsIn(params, OWN);
    const gone = labels(remove_labels, 'remove_labels').map((tag) => tag.trim().toLowerCase());
    if (!labels(add_labels, 'add_labels').length && !gone.length && !Object.keys(fields).length) wrong(`Send at least one of: add_labels, remove_labels, ${OWN.join(', ')}`);
    const all = [...new Set(ids)].map((id) => data.notes.find((n) => n.id === id) || { id });
    const fine = all.filter((n) => n.tags && !n.locked);
    for (const n of fine) put(n, { ...fields, tags: [...n.tags.filter((tag) => !gone.includes(tag.toLowerCase())), ...add_labels] });
    tell('updated', fine);
    return { notes: fine.map((n) => view(n)), failed: all.filter((n) => !fine.includes(n)).map((n) => ({ id: n.id, code: n.locked ? 'locked' : 'not_found' })) };
  },
  'labels.list'() {
    const all = new Map();
    for (const n of data.notes) for (const tag of n.tags) all.set(tag, (all.get(tag) || 0) + 1);
    return { labels: [...all].map(([name, n]) => ({ name, count: n })).sort((a, b) => a.name.localeCompare(b.name)) };
  },
  'labels.rename'({ from, to }) {
    if (!text(from, 'from', 255)?.trim() || !text(to, 'to', 255)?.trim()) wrong('Send "from" and "to"');
    const changed = data.notes.filter((n) => n.tags.some((tag) => isBelow(tag, from.trim(), true)));
    for (const n of changed) put(n, { tags: n.tags.map((tag) => (isBelow(tag, from.trim(), true) ? to.trim() + tag.slice(from.trim().length) : tag)) });
    tell('updated', changed);
    return { changed: changed.length };
  },
  'storage.get': ({ key }, kept) => ({ value: null, updated_at: null, ...(Object.hasOwn(kept, keyIn(key)) && kept[key]) }),
  'storage.set'({ key, value, updated_at }, kept) {
    const was = METHODS['storage.get']({ key }, kept);
    if (value === undefined) wrong('Send a "value" (any JSON; use storage.delete to remove a key)');
    if (updated_at !== undefined && updated_at !== was.updated_at) throw new RefusedError('Something else was kept here since you read it', 'conflict', was);
    const used = usedIn(kept);
    const next = { ...kept, [key]: { value, updated_at: now() } };
    if (usedIn(next) > LIMIT) throw new RefusedError("This doesn't fit: a module can keep 1024 KB for each person", 'storage_full', { used, limit: LIMIT });
    if (Object.keys(next).length > 1000) throw new RefusedError('A module can keep up to 1000 keys for each person', 'storage_full');
    kept[key] = next[key];
    keep();
    return { updated_at: kept[key].updated_at, used: usedIn(kept), limit: LIMIT };
  },
  'storage.delete'({ key }, kept) {
    const deleted = Object.hasOwn(kept, keyIn(key));
    delete kept[key];
    keep();
    return { deleted };
  },
  'storage.list': ({ prefix = '' }, kept) => ({
    items: Object.entries(kept)
      .filter(([key]) => !prefix || key.startsWith(keyIn(prefix, 'prefix')))
      .map(([key, { value, updated_at }]) => ({ key, size: sizeOf(key, value), updated_at }))
      .sort((a, b) => (a.key < b.key ? -1 : 1)),
    used: usedIn(kept),
    limit: LIMIT,
  }),
};

/** A moment passes, as on the way to a server. `preview.fail` in the console ('rate_limited', say) makes the next calls fail. */
async function onTheWay() {
  await new Promise((done) => setTimeout(done, window.preview?.slow ?? 40));
  const { fail } = window.preview || {};
  if (fail) throw new RefusedError(`The preview was told to fail: ${fail}`, fail);
}
/** One call of the module's. */
export async function call(id, method, params) {
  await onTheWay();
  // (As JSON, which is how it goes there and back: of a Date comes a text, and what is undefined is gone.)
  return { result: JSON.parse(JSON.stringify(METHODS[method](JSON.parse(JSON.stringify(params)), (data.storage[id] ||= {})))) };
}
/** A picture of the module's, kept by preview.mjs as long as that runs. */
export async function upload(id, file) {
  await onTheWay();
  const { url } = await (await fetch('/uploads/', { method: 'POST', body: file, headers: { 'Content-Type': file.type } })).json();
  const picture = await createImageBitmap(file).catch(() => null);
  return { result: { id: url.split('/').pop(), url, width: picture?.width, height: picture?.height, size: file.size, mime_type: file.type } };
}
export const allNotes = () => data.notes;
/** Change a note as if it happened on another device. */
export const changeNote = (id, fields) => METHODS['notes.update']({ id, ...fields });
/** What this module keeps, { key: value }; and keep something as if it happened on another device (undefined takes it away). */
export const keptBy = (id) => Object.fromEntries(Object.entries(data.storage[id] || {}).map(([key, { value }]) => [key, value]));
export const keepFor = (id, key, value) => METHODS[value === undefined ? 'storage.delete' : 'storage.set']({ key, value }, (data.storage[id] ||= {}));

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
