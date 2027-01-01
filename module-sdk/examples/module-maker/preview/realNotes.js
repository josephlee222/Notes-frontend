// The person's own notes, for trying a module with them. They are only read: what the module changes, and what is written in the note beside it, stays here. It answers as madeUpServer()
// does (module-sdk/preview/made-up.js), so nobody else has to know whose notes these are. Before a note is changed it is fetched into a made-up server that has only such notes, and what
// the app says later is put right by what they are there. Only storage is that of the made-up server beside it. Nothing of a note is kept anywhere but in here.
import { byName, fits, freshNotes, inOrder, madeUpServer, RefusedError, view, wanted } from '../../../preview/made-up.js';

const LISTS = 10_000; // ms that what the app said is good for
const NOTES = 30_000;
const MOST = 200; // notes that the app gives at once
const NEWEST = 20;
const OWN = ['tags', 'color', 'pinned', 'archived', 'reminder_at', 'updated_at']; // what can change without the text
const FROM_TEXT = ['tasks', 'due', 'excerpt', 'image']; // what the app finds out of the text
const pick = (from, keys) => Object.fromEntries(keys.filter((key) => from[key] !== undefined).map((key) => [key, from[key]]));
const copy = (v) => JSON.parse(JSON.stringify(v));
const isWhole = (note) => note?.content !== undefined;
/** For catch(): that a note is gone or locked is no trouble, all else is. */
function unlessGone(error) {
  if (!['http_404', 'locked'].includes(error.code)) throw error;
  return error.code;
}

/**
 * realNotes({ sdk, made, now, most }): sdk: { notes, labels }, of which only list() and get() are used; made: the made-up server that has what the module keeps; most: how often the app may be
 * asked in a minute (it lets the maker do 240 calls, and saving is among them). Gives what madeUpServer() gives, answer() with a promise, and
 *   data          { storage, notes: those that are here with their text }
 *   startAfresh() the notes are read anew, and what was changed only here is gone
 *   begin(one)    before a module starts: { empty }, whether there are no notes. one: it needs a note beside it, so there is one then
 *   beside, take(id)   the note beside it, or null, and another one in its place
 *   look(id)      a promise of what is known of a note, or null
 *   search(words) the newest notes with these words, or the newest of all
 *   onWrite(fn)   fn({ left }) when something was changed here. left: how many notes a new name of a label didn't get to
 *   onEnd(fn)     the app doesn't let the maker read notes any more
 */
export function realNotes({ sdk, made, now = Date.now, most = 60 }) {
  const asked = new Map(); // what the app was asked -> { until, answer }
  const times = []; // when that was, in the last minute
  const there = new Map(); // id -> the note as the app said it last
  const changed = new Set(); // the ids of those that are different here, or only here
  const writes = new Set();
  const ends = new Set();
  let beside = null; // the id of the note beside the module
  let newest = null; // a promise of the newest notes, as they were at the start
  // (It says itself what was changed in it.)
  const here = madeUpServer({
    notes: [],
    keep(_, notes) {
      if (!notes) return;
      for (const { id } of notes) changed.add(id);
      if (notes.length) writes.forEach((fn) => fn({ left: 0 }));
    },
  });
  const find = (id) => here.data.notes.find((n) => n.id === id);

  // ---- What the app says ----

  /** The same question once, as long as its answer is good. */
  function ask(question, good, run) {
    for (const [key, { until }] of asked) if (until <= now()) asked.delete(key);
    if (asked.has(question)) return asked.get(question).answer;
    while (times[0] <= now() - 60_000) times.shift();
    if (times.length >= most) return Promise.reject(new RefusedError(`Too many requests: the limit is ${most} a minute`, 'rate_limited'));
    times.push(now());
    const it = { until: Infinity };
    it.answer = run().then(
      (answer) => {
        it.until = now() + good;
        return answer;
      },
      ({ message, code = 'network' }) => {
        if (asked.get(question) === it) asked.delete(question);
        if (code === 'consent_needed') {
          newest = null;
          ends.forEach((fn) => fn());
        }
        throw new RefusedError(message, code);
      },
    );
    asked.set(question, it);
    return it.answer;
  }
  /** (A list has other things of a note than the note itself. Both are true as long as the text is the same.) */
  const hear = (note) => void there.set(note.id, { ...(there.get(note.id)?.edited_at === note.edited_at && there.get(note.id)), ...note });
  const read = (id) => ask(`note ${id}`, NOTES, () => sdk.notes.get(id).then((note) => (hear(note), note)));
  const list = (params) => ask(`list ${JSON.stringify(params)}`, LISTS, () => sdk.notes.list(params).then((found) => (found.notes.forEach(hear), found)));

  // ---- What is here ----

  /** The note is here now, as it is. whole: with its text, else as a list has it will do. */
  async function bring(id, whole = true) {
    const fine = (note) => note && (isWhole(note) || note.locked || !whole);
    if (fine(find(id))) return;
    const note = copy((!whole && there.get(id)) || (await read(id)));
    const had = find(id);
    if (fine(had)) return; // (somebody else waited for it, too)
    if (isWhole(note)) for (const key of ['excerpt', 'image']) delete note[key];
    if (had) here.data.notes.splice(here.data.notes.indexOf(had), 1, { ...note, ...pick(had, OWN) });
    else here.data.notes.push(note);
  }
  /** A note of here as modules see it. What the app found in its text is truer than what is found here, as long as that is the same text. */
  function right(note) {
    const was = there.get(note.id);
    if (!was || note.locked) return note;
    if (was.edited_at === note.edited_at) return { ...note, ...pick(was, FROM_TEXT.filter((key) => key in note)) };
    // (The address of a picture is a whole one in lists.)
    return note.image && was.image && isWhole(was) && note.image === view(was).image ? { ...note, image: was.image } : note;
  }
  const oneOf = ({ note }) => ({ note: right(note) });

  const METHODS = {
    __proto__: null,
    async 'notes.list'(params) {
      const what = wanted(params);
      if (!changed.size) return list(params);
      // A few more on both sides, as notes come and go by what was changed. (Twenty at a time: the next change then asks for the same ones.)
      const more = Math.ceil(changed.size / 20) * 20;
      const from = Math.max(0, what.offset - more);
      const found = [];
      let total = Infinity;
      for (let at = from; at < Math.min(what.offset + what.limit + more, total); at += MOST) {
        const part = await list({ ...params, offset: at, limit: Math.min(MOST, what.offset + what.limit + more - at) });
        found.push(...part.notes);
        total = part.total;
      }
      const isIn = new Set(found.map((n) => n.id));
      const out = [...changed].map((id) => there.get(id)).filter((was) => was && (isIn.has(was.id) || fits(was, what)));
      const into = here.data.notes.filter((n) => changed.has(n.id) && fits(n, what));
      const before = found.length ? out.filter((was) => !isIn.has(was.id) && inOrder(was, found[0]) < 0).length : 0;
      const all = [...found.filter((n) => !changed.has(n.id)), ...into].sort(inOrder);
      const first = what.offset - from + before;
      return { notes: all.slice(first, first + what.limit).map((n) => (changed.has(n.id) ? right(view(n)) : n)), total: total - out.length + into.length };
    },
    async 'notes.get'({ id }) {
      if (!find(id)) return { note: await read(id) };
      await bring(id);
      return oneOf(here.answer('notes.get', { id }));
    },
    'notes.create': (params) => here.answer('notes.create', params),
    async 'notes.update'(params) {
      await bring(params.id);
      return oneOf(here.answer('notes.update', params));
    },
    async 'notes.updateMany'(params) {
      const ids = Array.isArray(params.ids) ? [...new Set(params.ids.filter((id) => id && typeof id === 'string').slice(0, MOST))] : [];
      const why = new Map(); // id -> why it can't be had
      await Promise.all(ids.map((id) => bring(id, false).catch((error) => why.set(id, unlessGone(error)))));
      const { notes, failed } = here.answer('notes.updateMany', params);
      return { notes: notes.map(right), failed: failed.map((one) => (why.get(one.id) === 'locked' ? { ...one, code: 'locked' } : one)) };
    },
    async 'labels.list'() {
      const all = await ask('labels', LISTS, () => sdk.labels.list());
      if (!changed.size) return { labels: all };
      const counts = new Map(all.map(({ name, count }) => [name, count]));
      const add = (tags, n) => tags?.forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + n));
      for (const id of changed) {
        add(there.get(id)?.tags, -1);
        add(find(id).tags, 1);
      }
      return { labels: [...counts].filter(([, count]) => count > 0).map(([name, count]) => ({ name, count })).sort(byName) };
    },
    async 'labels.rename'(params) {
      const label = typeof params.from === 'string' && params.from.trim();
      let left = 0;
      if (label) {
        const { notes, total } = await list({ label, nested: true, archived: null, templates: true, limit: MOST });
        for (const { id } of notes) await bring(id, false);
        left = total - notes.length;
      }
      const answer = here.answer('labels.rename', params);
      if (left > 0) writes.forEach((fn) => fn({ left }));
      return answer;
    },
  };

  const it = {
    data: {
      get storage() {
        return made.data.storage;
      },
      get notes() {
        return here.data.notes.filter(isWhole);
      },
    },
    answer: async (method, params = {}) => (METHODS[method] ? copy(await METHODS[method](copy(params))) : made.answer(method, params)),
    get beside() {
      const note = find(beside);
      return isWhole(note) ? note : null;
    },
    change: here.change,
    watch: here.watch,
    startAfresh() {
      for (const all of [asked, there, changed]) all.clear();
      newest = null;
      here.startAfresh([]);
    },
    async begin(one) {
      newest ||= list({ limit: NEWEST });
      let found;
      try {
        found = await newest;
      } catch (error) {
        newest = null;
        throw error;
      }
      if (one && !it.beside) {
        // (The same one as before when it starts anew. And one that is gone since isn't the one.)
        for (const id of [beside, ...found.notes.filter((n) => !n.locked).map((n) => n.id)]) {
          if (id && !it.beside) await it.take(id).catch(unlessGone);
        }
        if (!it.beside) {
          here.data.notes.push(...freshNotes([{ id: 'own' }]));
          beside = 'own';
        }
      }
      return { empty: !found.total };
    },
    async take(id) {
      await bring(id);
      beside = id;
    },
    async look(id) {
      try {
        if (!find(id) && !there.has(id)) await read(id);
      } catch {
        return null;
      }
      return find(id) || there.get(id);
    },
    search: async (words) => (await it.answer('notes.list', { ...(words && { query: words }), limit: NEWEST })).notes,
    onWrite: (fn) => void writes.add(fn),
    onEnd: (fn) => void ends.add(fn),
  };
  return it;
}
