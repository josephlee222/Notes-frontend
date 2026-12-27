// The person's days, kept with the SDK's storage: the same on all their devices, and never in a note, which may be shared.
//
//   storage 'm:<month>'  { v: 1, since, d: { '<day of the month>': [mood, words, mood at, words at] } }
//       since     when this was kept for the first time: another one means that the person deleted what there was
//       mood      1 to 5 (moods.js), or 0 for a day whose plant was taken out
//       words     what the person wrote about it, or ''
//       at        when each was changed, in milliseconds
//   storage 'n:<day>'    the same for one day, noted down until it is in its month
//
// A month at a time, so a tap sends a few hundred bytes and years fit into what a module may keep. The last write under a key
// wins, though, and two devices may have the same month: so of each day the later mood and the later words count, whatever
// order the copies come in, and a device that sees its own missing sends it again.
//
// createStore() takes the SDK's storage, so store.test.js can hand it its own.
import { dayIn, monthOf } from './days.js';
import { moodOf } from './moods.js';

const MONTH = 'm:';
const NOTED = 'n:';
/** How long the words about a day may be. */
export const MOST_WORDS = 500;
const RETRY = [2_000, 5_000, 15_000, 30_000];
const AT_ONCE = 6;
// A copy this old is read again before it is written over, as another device may have added a day.
const FRESH_FOR = 5_000;
// Two devices that both began a month at the same moment are this close, at most.
const MEANWHILE = 60_000;

const [MOOD, WORDS, MOOD_AT, WORDS_AT] = [0, 1, 2, 3];
const NOTHING = [0, '', 0, 0];

const dayOf = (month, day) => `${month}-${String(day).padStart(2, '0')}`;
const time = (at, other) => (Number.isFinite(at) ? at : other);

/** A day as it was kept, or null when it isn't one. A mood that isn't known here is: a newer version of this module may have put
 *  it there, and saving the month from here must not lose that day. */
function cleanDay(entry) {
  if (!Array.isArray(entry)) return null;
  const [mood, words, moodAt, wordsAt] = entry;
  if (!Number.isInteger(mood) || mood < 0) return null;
  const at = time(moodAt, 0);
  return [mood, typeof words === 'string' ? words : '', at, time(wordsAt, at)];
}
function clean(stored) {
  const out = {};
  for (const [day, kept] of Object.entries(stored?.d || {})) {
    const entry = /^([1-9]|[12]\d|3[01])$/.test(day) && cleanDay(kept);
    if (entry) out[day] = entry;
  }
  return out;
}

/** Two copies of a day as one: the mood that was changed last, and the words that were. */
function join(a = NOTHING, b = NOTHING) {
  const mood = a[MOOD_AT] > b[MOOD_AT] ? a : b;
  const words = a[WORDS_AT] > b[WORDS_AT] ? a : b;
  return [mood[MOOD], words[WORDS], mood[MOOD_AT], words[WORDS_AT]];
}
/** Two copies of a month as one. */
export function merge(a, b) {
  const out = { ...a };
  for (const [day, entry] of Object.entries(b)) out[day] = join(out[day], entry);
  return out;
}
const newer = (a, b = NOTHING) => a[MOOD_AT] > b[MOOD_AT] || a[WORDS_AT] > b[WORDS_AT];
/** The days of `a` with something that `b` doesn't have yet. */
const beyond = (a, b) => Object.fromEntries(Object.entries(a || {}).filter(([day, entry]) => newer(entry, b[day])));

/** One month: what is known of it here, and what still has to be sent. */
function createMonth({ storage, name, wait, clock, onState }) {
  const key = MONTH + name;
  const keyOf = (day) => NOTED + dayOf(name, day);
  let kept = {}; // what the server has, as far as is known
  let since = null; // its own `since`; null when nothing is kept
  let read = 0; // when it was read
  let running = null;
  let timer = null;
  let tries = 0;
  const noted = new Map(); // day -> what was noted down of it
  const month = {
    days: null, // null until it was read
    stamp: null, // the server's updated_at for it; null when nothing is kept
    saves: 0, // how often it was saved from here
    /** Whether something isn't saved yet. */
    get pending() {
      return Object.keys(beyond(month.days, kept)).length > 0;
    },
    /** Get what the server has, unless that is what is here. `stamp`: its updated_at there now, or null. `early`: a promise of
     *  the month, asked for before that was known. */
    async sync(stamp, early = null) {
      if (month.days && month.stamp === stamp) return;
      take(stamp ? await (early || storage.get(key, null)) : null);
      month.stamp = stamp;
      if (early) read = 0; // (it may be older than its stamp)
      goOn();
    },
    /** Change the mood of a day, its words, or both. */
    change(day, { mood, words }) {
      const was = month.days?.[day] || NOTHING;
      const at = (before) => Math.max(clock(), before + 1);
      month.days = { ...month.days, [day]: [mood ?? was[MOOD], words ?? was[WORDS], mood == null ? was[MOOD_AT] : at(was[MOOD_AT]), words == null ? was[WORDS_AT] : at(was[WORDS_AT])] };
    },
    /** Take in what was noted down for a day (on a page that was left before it could save it). */
    adopt(day, entry) {
      if (entry) month.days = merge(month.days, { [day]: entry });
      noted.set(day, entry || NOTHING);
      if (month.pending) goOn();
      else forget();
    },
    /** Whether what was noted down for a day came from here. */
    noted: (day) => noted.has(day),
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
      // The page may be gone before the month can be saved: what is new goes out at once.
      if (month.pending && (running || stale())) noteDown();
      if (running) await running;
      if (!month.pending || running) return;
      running = save();
      await running;
    },
  };
  const stale = () => Math.abs(clock() - read) > FRESH_FOR || tries > 0;
  const goOn = () => month.pending && !timer && !running && month.later(0);
  /** Put what the server has together with what is here. */
  function take(stored) {
    const theirs = clean(stored);
    const begun = stored ? time(stored.since, 0) : null;
    // The person deleted this in the settings: only what is new here is left of it.
    if (since != null && (begun == null || Math.abs(begun - since) > MEANWHILE)) month.days = beyond(month.days, kept);
    since = begun;
    kept = theirs;
    month.days = merge(month.days || {}, theirs);
    read = clock();
  }
  function noteDown() {
    for (const [day, entry] of Object.entries(beyond(month.days, kept))) {
      if (noted.has(day) && !newer(entry, noted.get(day))) continue;
      noted.set(day, entry);
      storage.set(keyOf(day), entry).catch(() => {}); // (the month says what is wrong)
    }
  }
  function forget() {
    for (const [day, entry] of noted) {
      if (newer(entry, kept[day])) continue;
      noted.delete(day);
      storage.delete(keyOf(day)).catch(() => {}); // (then the next page that opens does it)
    }
  }
  async function save() {
    let error = null;
    try {
      if (stale()) take(await storage.get(key, null));
      const { days } = month; // (more may come meanwhile)
      since ??= clock();
      month.stamp = (await storage.set(key, { v: 1, since, d: days })).updated_at;
      month.saves++;
      kept = days;
      tries = 0;
      forget();
    } catch (e) {
      error = e;
    }
    running = null;
    if (!error) goOn();
    // (Full storage doesn't get better by itself: the next change tries again.)
    else if (error.code !== 'storage_full') month.later(RETRY[Math.min(tries, RETRY.length - 1)]);
    if (error) tries++;
    onState(error);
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
        name,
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

  /** Put what a page noted down before it was left where it belongs. */
  async function adopt(day) {
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || months.get(monthOf(day))?.noted(dayIn(day))) return;
    const entry = cleanDay(await storage.get(NOTED + day, null));
    await openAll([monthOf(day)]);
    of(monthOf(day)).adopt(dayIn(day), entry);
    onChange();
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
        .map((d) => ({ day: dayOf(name, d), mood: days[d][MOOD], words: days[d][WORDS] }));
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
      const early = first && !months.get(first)?.days ? storage.get(MONTH + first, null) : null;
      early?.catch(() => {}); // (sync() below says so, if it comes to that)
      const saves = new Map([...months].map(([name, month]) => [name, month.saves]));
      const { items } = await storage.list();
      const under = (prefix) => items.filter((i) => i.key.startsWith(prefix)).map((i) => [i.key.slice(prefix.length), i.updated_at]);
      stamps = new Map(under(MONTH));
      // (What was saved while the list was on its way may not be in it.)
      for (const [name, month] of months) if (month.saves !== (saves.get(name) || 0)) stamps.set(name, month.stamp);
      await openAll([...new Set([...months.keys(), ...(first ? [first] : [])])], { [first]: early });
      await Promise.all(under(NOTED).map(([day]) => adopt(day)));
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
