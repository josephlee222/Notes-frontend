// A made-up server: notes, labels and what a module keeps, answered as the real one does (app/modules/custom/rpc.py and storage.py in the backend). It has no page
// and no memory of its own, so whoever makes one says where it is kept: server.js does for the repository's preview, and the module maker has one for each module that is tried there.
import { SAMPLES } from './samples.js';

const LIMIT = 2 ** 20;
const MOST_KEYS = 1000;
/** How many bytes all of it takes, as the real one counts them. */
const usedBy = (storage) => Object.entries(storage).reduce((n, [key, { value }]) => n + new TextEncoder().encode(key + JSON.stringify(value)).length, 0);
const now = () => new Date().toISOString().replace('Z', '000Z');
// (randomUUID isn't there on a page that came over plain http.)
const newId = () => crypto.randomUUID?.() || `note-${Math.random().toString(36).slice(2)}`;
/** The notes of a new one, each some hours older than the one before. */
export const freshNotes = (samples = SAMPLES) =>
  samples.map((n, i) => {
    const at = new Date(Date.now() - (i + 1) * 5 * 3600_000).toISOString().replace('Z', '000Z');
    return { id: `sample-${i + 1}`, title: '', content: '', tags: [], color: 'default', pinned: false, archived: false, reminder_at: null, permission: 'owner', locked: false, template: false, created_at: at, updated_at: at, edited_at: at, ...n };
  });

/** What the server says no with: `code` as in the SDK. */
export class RefusedError extends Error {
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
function put(note, fields) {
  for (const k of ['title', 'content', 'tags', 'color', 'pinned', 'archived', 'reminder_at']) if (k in fields) note[k] = fields[k];
  note.updated_at = now();
  if ('title' in fields || 'content' in fields) note.edited_at = note.updated_at;
}

/**
 * madeUpServer({ notes, storage, keep }) gives
 *   answer(method, params)   what the server says to one call, or an error with a code
 *   data                     { notes, storage } as they are now
 *   change(id, fields)       a note is changed as if it happened on another device
 *   startAfresh(notes)       everything as it was at first, or with other notes
 *   watch(fn)                fn([{ id, type, updated_at }]) a moment after notes changed. Gives a function that stops it
 * keep(data): runs after every change, to put it somewhere.
 */
export function madeUpServer({ notes = freshNotes(), storage = {}, keep = () => {} } = {}) {
  const data = { storage, notes };
  const watchers = new Set();
  let heard = [];
  /** (A moment later, as it goes with a server.) */
  function tell(type, changed) {
    keep(data);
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
      const note = { ...freshNotes([{}])[0], id: newId(), title: '', content: '', tags: [], color: 'default', pinned: false, created_at: at };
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
      const next = { ...data.storage, [key]: { value, updated_at: now() } };
      const used = usedBy(next);
      if (used > LIMIT || Object.keys(next).length > MOST_KEYS) throw new RefusedError("This doesn't fit", 'storage_full', { used: usedBy(data.storage), limit: LIMIT });
      data.storage = next;
      keep(data);
      return { updated_at: next[key].updated_at, used, limit: LIMIT };
    },
    'storage.delete'({ key }) {
      const deleted = key in data.storage;
      delete data.storage[key];
      keep(data);
      return { deleted };
    },
    'storage.list': ({ prefix = '' }) => ({
      items: Object.entries(data.storage)
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, { value, updated_at }]) => ({ key, size: JSON.stringify(value).length, updated_at })),
      used: usedBy(data.storage),
      limit: LIMIT,
    }),
  };

  return {
    data,
    answer: (method, params) => structuredClone(METHODS[method](params || {})),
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
