// A made-up server: notes, labels and what a module keeps, answered as the real one does (app/modules/custom/rpc.py and storage.py in the backend). It has no page
// and no memory of its own, so whoever makes one says where it is kept: server.js does for the repository's preview, and the module maker has one for each module that is tried there.
import { SAMPLES } from './samples.js';

const LIMIT = 2 ** 20;
const sizeOf = (key, value) => new TextEncoder().encode(key + JSON.stringify(value)).length;
/** How many bytes all of it takes, as the real one counts them. */
const usedIn = (kept) => Object.entries(kept).reduce((n, [key, { value }]) => n + sizeOf(key, value), 0);
// (The real one knows millionths of a second, so no two changes have the same time. Here the last three digits count.)
let nth = 0;
const now = () => new Date().toISOString().replace('Z', `${String((nth = (nth + 1) % 1000)).padStart(3, '0')}Z`);
// (randomUUID isn't there on a page that came over plain http.)
const newId = () => crypto.randomUUID?.() || `note-${Math.random().toString(36).slice(2)}`;
/** The notes of a new one, each some hours older than the one before. */
export const freshNotes = (samples = SAMPLES) =>
  samples.map((n, i) => {
    const at = new Date(Date.now() - (i + 1) * 5 * 3600_000).toISOString().replace('Z', '000Z');
    return { id: `sample-${i + 1}`, title: '', content: '', tags: [], color: null, pinned: false, archived: false, reminder_at: null, permission: 'owner', locked: false, template: false, created_at: at, updated_at: at, edited_at: at, ...n };
  });

/** What the server says no with: `code` as in the SDK. */
export class RefusedError extends Error {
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
const whole = (v, key, least, most) => (Number.isInteger(v) && v >= least && v <= most ? v : wrong(`"${key}" must be a whole number from ${least} to ${most}`));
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

/** A note as modules see it. (One that comes without its text is out of a list: it has what a list shows.) */
export function view(n, full) {
  const { content, ...out } = { ...n, shared: n.permission !== 'owner' };
  if (n.locked) return { ...out, title: null, reminder_at: undefined };
  if (content === undefined) return out;
  const items = [...content.matchAll(/^\s*[-*] \[([ x])\] (.*)$/gm)];
  const open = items.filter((i) => i[1] === ' ');
  const due = open.map((i) => /📅 (\d{4}-\d\d-\d\d)/.exec(i[2])?.[1]).filter(Boolean);
  out.tasks = items.length ? { done: items.length - open.length, total: items.length } : null;
  out.due = due.sort()[0] || null;
  if (full) return { ...out, content };
  return { ...out, excerpt: plain(content).slice(0, 200), image: /!\[.*?\]\((\S+?)\)/.exec(content)?.[1] || null };
}

/** What notes.list is to find, out of its params: for fits(). */
export function wanted({ query, label, nested = false, archived = false, templates = false, limit = 20, offset = 0 }) {
  whole(limit, 'limit', 1, 200);
  whole(offset, 'offset', 0, 100_000);
  if (archived !== null) flag(archived, 'archived');
  flag(nested, 'nested');
  flag(templates, 'templates');
  text(label, 'label', 255);
  return { words: (text(query, 'query', 200) || '').toLowerCase().split(/\s+/).filter(Boolean), label, nested, archived, templates, limit, offset };
}
/** Whether it finds this note. */
export const fits = (n, { words, label, nested, archived, templates }) =>
  (archived == null || n.archived === archived) &&
  (templates || !n.template) &&
  (!label || n.tags.some((tag) => isBelow(tag, label, nested))) &&
  (!words.length || (!n.locked && words.every((w) => [n.title, n.content ?? n.excerpt, ...n.tags].join('\n').toLowerCase().includes(w))));
/** In which order it gives them, for sort(). */
export const inOrder = (a, b) => b.pinned - a.pinned || (a.edited_at < b.edited_at ? 1 : a.edited_at > b.edited_at ? -1 : 0);
/** And labels. */
export const byName = (a, b) => a.name.localeCompare(b.name);

function put(note, { tags, ...fields }) {
  const said = ['title', 'content'].filter((k) => k in fields);
  for (const k of said) fields[k] ??= '';
  Object.assign(note, fields, tags && { tags: each(tags) });
  // (How someone organises a note of somebody else's doesn't change that note.)
  if (said.length || note.permission === 'owner') note.updated_at = now();
  if (said.length) note.edited_at = note.updated_at;
}

/**
 * madeUpServer({ notes, storage, keep }) gives
 *   answer(method, params, kept)   what the server says to one call, or an error with a code. kept: what the module that asks keeps, where the storage is for several
 *   data                     { notes, storage } as they are now. storage: key -> { value, updated_at }
 *   change(id, fields)       a note is changed as if it happened on another device
 *   startAfresh(notes)       everything as it was at first, or with other notes
 *   watch(fn)                fn([{ id, type, updated_at }]) a moment after notes changed. Gives a function that stops it
 * keep(data, notes): runs after every change, to put it somewhere. notes: those that were changed, when it was notes.
 */
export function madeUpServer({ notes = freshNotes(), storage = {}, keep = () => {} } = {}) {
  const data = { storage, notes };
  const watchers = new Set();
  let heard = [];
  /** (A moment later, as it goes with a server.) */
  function tell(type, changed) {
    keep(data, changed);
    heard.push(...changed.map((n) => ({ id: n.id, type, updated_at: n.updated_at })));
    setTimeout(() => {
      const changes = heard;
      heard = [];
      if (changes.length) watchers.forEach((fn) => fn(changes));
    }, 150);
  }
  const noteOf = (id) => {
    const note = data.notes.find((n) => n.id === id);
    if (!note) throw new RefusedError('Note not found', 'http_404');
    if (note.locked) throw new RefusedError("This note is locked; modules can't open it", 'locked');
    return note;
  };

  // (kept: what this module keeps.)
  const METHODS = {
    'notes.list'(params) {
      const what = wanted(params);
      const found = data.notes.filter((n) => fits(n, what)).sort(inOrder);
      return { notes: found.slice(what.offset, what.offset + what.limit).map((n) => view(n)), total: found.length };
    },
    'notes.get': ({ id }) => ({ note: view(noteOf(id), true) }),
    'notes.create'(params) {
      const at = now();
      const note = { ...freshNotes([{}])[0], id: newId(), created_at: at };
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
      return { labels: [...all].map(([name, n]) => ({ name, count: n })).sort(byName) };
    },
    'labels.rename'({ from, to }) {
      if (!text(from, 'from', 255)?.trim() || !text(to, 'to', 255)?.trim()) wrong('Send "from" and "to"');
      const changed = data.notes.filter((n) => n.tags.some((tag) => isBelow(tag, from.trim(), true)));
      for (const n of changed) put(n, { tags: n.tags.map((tag) => (isBelow(tag, from.trim(), true) ? to.trim() + tag.slice(from.trim().length) : tag)) });
      tell('updated', changed);
      return { changed: changed.length };
    },
    'packages.asked': () => ({ asked: [] }),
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
      keep(data);
      return { updated_at: kept[key].updated_at, used: usedIn(kept), limit: LIMIT };
    },
    'storage.delete'({ key }, kept) {
      const deleted = Object.hasOwn(kept, keyIn(key));
      delete kept[key];
      keep(data);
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

  return {
    data,
    // (As JSON, which is how it goes there and back: of a Date comes a text, and what is undefined is gone.)
    answer: (method, params = {}, kept = data.storage) => JSON.parse(JSON.stringify(METHODS[method](JSON.parse(JSON.stringify(params)), kept))),
    change: (id, fields) => METHODS['notes.update']({ id, ...fields }),
    startAfresh(fresh = freshNotes()) {
      data.notes = fresh;
      data.storage = {};
      keep(data);
    },
    watch(fn) {
      watchers.add(fn);
      return () => watchers.delete(fn);
    },
  };
}
