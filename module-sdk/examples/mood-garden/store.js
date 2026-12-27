// The person's days, kept with the SDK's storage: the same on all their devices, and never in a note, which may be shared.
//
//   storage 'm:<month>'  { v: 1, d: { '<day of the month>': [mood, words, at] } }
//       mood   1 to 5 (moods.js), or 0 for a day whose plant was taken out
//       words  what the person wrote about it, or ''
//       at     when that was, in milliseconds: of two devices that changed one day, the later one counts
//
// A month at a time, so a tap sends a few hundred bytes and years fit into what a module may keep. createStore() takes the
// SDK's storage, so store.test.js can hand it its own.
import { dayIn, monthOf } from './days.js';
import { moodOf } from './moods.js';

const PREFIX = 'm:';
/** How long the words about a day may be. */
export const MOST_WORDS = 500;
const RETRY = [2_000, 5_000, 15_000, 30_000];
const AT_ONCE = 6;
// A copy this old is read again before it is written over, as another device may have added a day.
const FRESH_FOR = 5_000;

const [MOOD, WORDS, AT] = [0, 1, 2];

/** Days as they were kept, without what isn't one. A mood that isn't known here stays: a newer version of this module may have
 *  put it there, and saving the month from here must not lose that day. */
function clean(stored) {
  const out = {};
  for (const [day, entry] of Object.entries(stored?.d || {})) {
    if (!/^([1-9]|[12]\d|3[01])$/.test(day) || !Array.isArray(entry)) continue;
    const [mood, words, at] = entry;
    if (!Number.isInteger(mood) || mood < 0) continue;
    out[day] = [mood, typeof words === 'string' ? words : '', Number.isFinite(at) ? at : 0];
  }
  return out;
}
/** Two copies of a month as one: of each day the one that was changed last. */
export function merge(a, b) {
  const out = { ...a };
  for (const [day, entry] of Object.entries(b)) if (!out[day] || entry[AT] > out[day][AT]) out[day] = entry;
  return out;
}

/** One month: what is known of it here, and what still has to be sent. */
function createMonth({ storage, key, wait, clock, onState }) {
  let running = null;
  let timer = null;
  let tries = 0;
  let edits = 0;
  let sent = 0;
  let read = 0;
  let mine = {}; // day -> { mood?, words? }: what was changed here and isn't saved yet
  const month = {
    days: null, // null until it was read
    stamp: null, // the server's updated_at for it; null when nothing is kept
    saves: 0, // how often it was saved from here
    /** Not saved yet. */
    get pending() {
      return edits !== sent;
    },
    /** Get what the server has, unless that is what is here. `stamp`: its updated_at there now, or null. `early`: a promise of
     *  the month, asked for before that was known. */
    async sync(stamp, early = null) {
      if (month.days && month.stamp === stamp) return;
      take(stamp ? await (early || storage.get(key, null)) : null);
      month.stamp = stamp;
      if (early) read = 0; // (it may be older than its stamp)
    },
    /** Change the mood of a day, its words, or both. */
    change(day, given) {
      const [mood, words, at] = month.days?.[day] || [0, '', 0];
      month.days = { ...month.days, [day]: [given.mood ?? mood, given.words ?? words, Math.max(clock(), at + 1)] };
      mine[day] = { ...mine[day], ...given };
      edits++;
    },
    /** Save it, now or in `ms`. Resolves once that was tried; a failure is tried again by itself. */
    later(ms) {
      // (What waits already goes when its time comes, however much is added: else nothing is sent while someone writes on.)
      if (timer && ms && !tries) return;
      clearTimeout(timer);
      timer = wait(() => month.flush(), ms);
    },
    async flush() {
      clearTimeout(timer);
      timer = null;
      if (running) await running;
      if (!month.pending || running) return;
      running = save();
      await running;
    },
  };
  /** Put what the server has together with what was changed here. Only ever with the answer in hand: what is done while one
   *  waits for it would be lost. */
  function take(stored) {
    const theirs = clean(stored);
    // (Nothing there: the person deleted it in the settings. Then only what is new here is left.)
    const ours = stored ? month.days || {} : Object.fromEntries(Object.keys(mine).map((day) => [day, month.days[day]]));
    const all = merge(ours, theirs);
    // Someone who only changed the mood here didn't mean the words that another device has by now, and the other way round.
    for (const [day, own] of Object.entries(mine)) {
      const there = theirs[day];
      if (there?.[MOOD] && all[day] !== there) all[day] = [own.mood ?? there[MOOD], own.words ?? there[WORDS], all[day][AT]];
    }
    month.days = all;
    read = clock();
  }
  async function save() {
    try {
      if (Math.abs(clock() - read) > FRESH_FOR || tries) take(await storage.get(key, null));
      const upTo = edits; // (more may come meanwhile, with a timer of its own)
      month.stamp = (await storage.set(key, { v: 1, d: month.days })).updated_at;
      month.saves++;
      read = clock();
      sent = upTo;
      tries = 0;
      if (!month.pending) mine = {};
      running = null;
      onState();
    } catch (e) {
      running = null;
      // (Full storage doesn't get better by itself: the next change tries again.)
      if (e.code !== 'storage_full') month.later(RETRY[Math.min(tries, RETRY.length - 1)]);
      tries++;
      onState(e);
    }
  }
  return month;
}

/** onChange() runs whenever there is something new to show, onState() when a save worked or failed (see `problem`). */
export function createStore({ storage, onChange = () => {}, onState = () => {}, wait = setTimeout, clock = Date.now }) {
  const months = new Map();
  const problems = new Map();
  let stamps = null; // month -> its updated_at on the server, as far as is known; null before the first look

  const of = (name) => {
    if (!months.has(name)) {
      const month = createMonth({
        storage,
        key: PREFIX + name,
        wait,
        clock,
        onState(e) {
          if (e) problems.set(name, e);
          else problems.delete(name);
          stamps?.set(name, month.stamp);
          onState();
        },
      });
      months.set(name, month);
    }
    return months.get(name);
  };

  async function openAll(names, early = {}) {
    const rest = names.filter((name) => !months.get(name)?.days || months.get(name).stamp !== (stamps?.get(name) ?? null));
    let error = null;
    await Promise.all(
      Array.from({ length: Math.min(AT_ONCE, rest.length) }, async () => {
        for (let name; (name = rest.shift()); ) {
          try {
            await of(name).sync(stamps?.get(name) ?? null, early[name]);
            onChange();
          } catch (e) {
            error = e;
          }
        }
      }),
    );
    if (error) throw error;
  }

  const store = {
    /** Why something isn't saved yet, or null. */
    get problem() {
      return [...problems.values()][0] || null;
    },
    get pending() {
      return [...months.values()].some((m) => m.pending);
    },
    /** Whether a month was read, or has nothing to read. */
    ready: (name) => !!months.get(name)?.days || (!!stamps && !stamps.get(name)),
    /** What is known of a day: { mood, words }, or null when nothing grows there. */
    get(day) {
      const entry = months.get(monthOf(day))?.days?.[dayIn(day)];
      return moodOf(entry?.[MOOD]) ? { mood: entry[MOOD], words: entry[WORDS] } : null;
    },
    /** All planted days of a month that was read, in order: [{ day, mood, words }]. */
    daysIn(name) {
      const days = months.get(name)?.days || {};
      return Object.keys(days)
        .map(Number)
        .sort((a, b) => a - b)
        .filter((d) => moodOf(days[d][MOOD]))
        .map((d) => ({ day: `${name}-${String(d).padStart(2, '0')}`, mood: days[d][MOOD], words: days[d][WORDS] }));
    },
    /** The months that have something, the oldest first. */
    get months() {
      const all = new Set([...(stamps || [])].filter(([, stamp]) => stamp).map(([name]) => name));
      for (const [name, month] of months) if (month.days && Object.values(month.days).some((e) => moodOf(e[MOOD]))) all.add(name);
      return [...all].sort();
    },

    /** Look what the server has, and read again the months here that are different there. `first`: a month to read as well, at
     *  the same time, as that is what one waits for. */
    async refresh(first = null) {
      const early = first && !months.get(first)?.days ? storage.get(PREFIX + first, null) : null;
      early?.catch(() => {}); // (sync() below says so, if it comes to that)
      const saves = new Map([...months].map(([name, month]) => [name, month.saves]));
      const { items } = await storage.list(PREFIX);
      stamps = new Map(items.map((i) => [i.key.slice(PREFIX.length), i.updated_at]));
      // (What was saved while the list was on its way may not be in it.)
      for (const [name, month] of months) if (month.saves !== (saves.get(name) || 0)) stamps.set(name, month.stamp);
      await openAll([...new Set([...months.keys(), ...(first ? [first] : [])])], { [first]: early });
    },
    /** Read these months, unless they are here. */
    open: (names) => openAll(names),

    /** Plant something, or change what is there: { mood?, words? }. Words may wait a moment before they are sent. */
    set(day, { mood, words }, { soon = 0 } = {}) {
      const month = of(monthOf(day));
      month.change(dayIn(day), { ...(mood != null && { mood }), ...(words != null && { words: [...words].slice(0, MOST_WORDS).join('') }) });
      month.later(soon);
      onChange();
    },
    /** Take a day's plant out. Gives a function that puts it back. */
    remove(day) {
      const was = store.get(day);
      store.set(day, { mood: 0, words: '' });
      return () => was && store.set(day, was);
    },
    /** Send now what is still waiting. */
    flush: () => Promise.all([...months.values()].map((m) => m.flush())),
  };
  return store;
}
