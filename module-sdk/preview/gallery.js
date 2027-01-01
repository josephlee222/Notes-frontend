// The gallery of the made-up server (made-up.js): what people share in a module, answered as the real one does (app/modules/custom/gallery.py in the backend).
import { count, flag, RefusedError, text, wrong } from './refuse.js';

const PEOPLE = ['Mei', 'Ada', 'Jonas', '陽子', 'Sam', 'Noor', '家豪'];
const MY_NAME = 'You';
const ITEMS_MOST = 50; // of one person's
const CONTENT_MOST = 300 * 1024;
const HOUR = 3600_000;

const sizeOf = (value) => new TextEncoder().encode(JSON.stringify(value)).length;
/** As it is looked for: wide letters as plain ones, and no capitals. */
const folded = (words) => words.normalize('NFKC').toLowerCase();
const wordsOf = ({ title, title_localized, description, description_localized }) => folded([title, description, ...Object.values(title_localized || {}), ...Object.values(description_localized || {})].join('\n'));
const refuse = (message, code, more) => {
  throw new RefusedError(message, code, more);
};
const time = (at) => new Date(at).toISOString().replace('Z', '000Z');

/**
 * What a gallery begins with, from as much as is said of each: { kind, title, content } at least, and what else an item has. The first ones were shared
 * last, and the author, how many took it and the rest are made up where they aren't given.
 */
export const galleryItems = (samples) =>
  samples.map((sample, i) => {
    const at = time(Date.now() - (i * 31 + 2) * HOUR);
    const { mine = false } = sample;
    const all = { description: '', languages: ['en'], card: {}, author: mine ? MY_NAME : PEOPLE[i % PEOPLE.length], takes: (i * 37) % 53, revision: 1, made_with: '1.0.0', created_at: at, updated_at: at, ...sample };
    return { id: `shared-${i + 1}`, mine, size: sizeOf(all.card) + sizeOf(all.content), ...all };
  });

/** data.gallery: the items; keep(): runs after a change. */
export function galleryMethods(data, keep) {
  const find = (id) => data.gallery.find((item) => item.id === id) || refuse('No longer shared', 'gone');
  const own = (id) => (find(id).mine ? find(id) : refuse('Only its author can change it', 'not_yours'));
  const view = ({ content: _content, ...item }) => item;
  return {
    'gallery.list'({ kind, query, mine = false, sort = 'popular', limit = 24, offset = 0 }) {
      count(limit, 'limit', 1, 60);
      count(offset, 'offset', 0, 100_000);
      flag(mine, 'mine');
      text(kind, 'kind', 20);
      if (!['popular', 'new'].includes(sort)) wrong('"sort" must be popular or new');
      const words = folded(text(query, 'query', 100) || '').split(/\s+/).filter(Boolean);
      const later = (a, b) => (a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : a.id < b.id ? -1 : 1);
      const found = data.gallery
        .filter((item) => (mine ? item.mine : !item.hidden) && (!kind || item.kind === kind))
        .filter((item) => words.every((word) => wordsOf(item).includes(word)))
        .sort((a, b) => (sort === 'popular' && b.takes - a.takes) || later(a, b));
      return { items: found.slice(offset, offset + limit).map(view), total: found.length };
    },
    'gallery.get': ({ id }) => ({ item: find(id) }),
    'gallery.take'({ id }) {
      const item = find(id);
      if (!item.mine) item.takes += 1;
      keep();
      return { takes: item.takes };
    },
    'gallery.remove'({ id }) {
      data.gallery.splice(data.gallery.indexOf(own(id)), 1);
      keep();
      return { removed: true };
    },
    // These two are for the app's windows, and no calls of a module's.
    share({ id, key, ...item }, { version = '1.0.0' } = {}) {
      const size = sizeOf(item.card) + sizeOf(item.content);
      if (sizeOf(item.content) > CONTENT_MOST) refuse('Too large: the limit is 300 KB', 'too_big', { size, limit: CONTENT_MOST });
      if (!item.title.trim()) wrong('Add a title');
      const ownId = key == null ? `mine-${Date.now().toString(36)}-${data.gallery.length}` : `mine-${key}`;
      const was = id == null ? data.gallery.find((one) => one.id === ownId) : own(id);
      if (!was && data.gallery.filter((one) => one.mine).length >= ITEMS_MOST) refuse("You've shared too many. Stop sharing one first.", 'gallery_full');
      const at = time(Date.now());
      const now = { takes: 0, created_at: at, id: ownId, author: MY_NAME, mine: true, ...was, ...item, revision: (was?.revision || 0) + 1, size, made_with: version, updated_at: at };
      if (was) data.gallery.splice(data.gallery.indexOf(was), 1, now);
      else data.gallery.push(now);
      keep();
      return { id: now.id, revision: now.revision, ...(now.hidden && { hidden: true }) };
    },
    report: ({ id }) => ({ reported: !!find(id) }),
  };
}
