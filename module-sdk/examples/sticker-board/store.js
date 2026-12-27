// What is kept with the SDK's storage: the same on all the person's devices, and never in a note, which may be shared.
//
//   'boards'      the boards: things { name, made }, by the board's id
//   'b:<id>'      one board: its things (kinds.js), by their ids, and '#paper' with { paper }
//   'view'        { board, recent }: the board that was open last, and the stickers used last
//   'late'        photos that were still being uploaded when the page was left (photos.js)
//
// 'boards' and the boards are lists of things of one shape, each kept under one key:
//
//   { v: 1, since, kept: { <id>: { ..., at } }, gone: { <id>: at } }
//       at      when it was changed last, in milliseconds; in `gone`, when it was taken away
//       since   when this was kept for the first time: another one means that the person deleted what there was
//
// Two devices may have the same board open. Nothing is written over what another device kept meanwhile: the server says so, and both are
// put together and sent again. Of each thing the later change counts, whatever order the copies come in; and when both changed it since
// they last knew of each other, one its place and the other its words, both hold (merge.js).
//
// createList() takes the SDK's storage, so store.test.js can hand it its own.
import { onto } from './merge.js';

const RETRY = [2_000, 5_000, 15_000, 30_000];
/** What was seen on the server so long ago is seen again when someone comes back to the board. */
const FRESH_FOR = 15_000;
/** At most one save in this time, while someone goes on changing things. */
const APART = 1_200;
/** Two devices that both began a list at the same moment are this close, at most. */
const MEANWHILE = 60_000;
/** How long it is remembered that something was taken away: a device that slept longer than this may bring it back. */
const REMEMBER = 90 * 86_400_000;

const time = (at) => (Number.isFinite(at) ? at : 0);
const isThing = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** { id: { at, value } } of what is kept; value null for what was taken away. */
function opened(stored) {
  const out = new Map();
  for (const [id, { at, ...value }] of Object.entries(isThing(stored?.kept) ? stored.kept : {}).filter(([, v]) => isThing(v))) out.set(id, { at: time(at), value });
  for (const [id, at] of Object.entries(isThing(stored?.gone) ? stored.gone : {})) if (!(out.get(id)?.at > time(at))) out.set(id, { at: time(at), value: null });
  return out;
}

/**
 * One list of things. onChange(ids) runs when things came or went or changed that weren't changed from here; onState(error) when a
 * save worked (null) or didn't. A thing with `waits` isn't sent: it is still on its way to being one (a photo).
 */
export function createList({ storage, key, onChange = () => {}, onState = () => {}, wait = setTimeout, stop = clearTimeout, clock = Date.now }) {
  let mine = new Map(); // id -> { at, value }
  let theirs = new Map(); // id -> { at, value }: what the server has, as far as is known
  let since = null; // null while nothing is kept
  let stamp = null; // the server's updated_at for it; null when nothing is kept
  let looked = -Infinity; // when it was seen last what the server has
  let looking = null;
  let saving = null;
  let onWay = new Map(); // id -> at: what is being saved
  const own = new Set(); // `${id} ${at}` of what was sent from here and never answered: the server may have it
  let saved = -Infinity;
  let timer = null;
  let tries = 0;
  let closed = false;

  const unsent = ([id, { at, value }]) => at > (theirs.get(id)?.at ?? 0) && !value?.waits;
  const list = {
    /** Whether what the server has was seen. (Set it for a list that is new: nothing can be there yet.) */
    ready: false,
    get pending() {
      return [...mine].some(unsent);
    },
    get: (id) => mine.get(id)?.value || null,
    /** Whether it was there once and was taken away (after: later than that). */
    gone: (id, after = -Infinity) => mine.get(id)?.value === null && mine.get(id).at > after,
    /** [[id, value]], in no order. */
    get all() {
      return [...mine].filter(([, m]) => m.value).map(([id, m]) => [id, m.value]);
    },
    /** Put things there, change them, or take them away (null): { id: value }. */
    set(things) {
      for (const [id, value] of Object.entries(things)) mine.set(id, { at: Math.max(clock(), (mine.get(id)?.at || 0) + 1), value });
      if (list.pending) later(tries ? 0 : Math.max(0, saved + APART - clock()));
    },
    /** See what the server has, unless that was done just now. */
    look: ({ again = false } = {}) => {
      if (looking) return looking;
      if (!again && isFresh()) return Promise.resolve();
      looking = look().finally(() => (looking = null));
      return looking;
    },
    /** Send what is unsent. `now`: the page may be about to go, so nothing else can be asked first. */
    async flush({ now = false } = {}) {
      stop(timer);
      timer = null;
      if (saving && !now) await saving;
      if (closed || !list.pending || (saving && !now)) return;
      if (saving && [...mine].every(([id, m]) => !unsent([id, m]) || onWay.get(id) === m.at)) return;
      // While a save is on its way nobody knows yet what this one is written over, and when the page goes nobody will hear that it was
      // refused: so it is sent without asking. But only when what the server has was seen just now, or it would cost all that was done on
      // another device since.
      const run = save(!!saving && Math.abs(clock() - looked) < FRESH_FOR).finally(() => saving === run && (saving = null));
      saving = run;
      await run;
    },
    /** Nothing is sent from here any more. Resolves when what was on its way is there. */
    async close() {
      closed = true;
      stop(timer);
      await saving;
    },
  };
  const isFresh = () => list.ready && !tries && Math.abs(clock() - looked) < FRESH_FOR;

  function later(ms) {
    if (closed || (timer && ms)) return;
    stop(timer);
    timer = wait(() => list.flush(), ms);
  }

  async function look() {
    const before = stamp;
    // The first time all of it is wanted. After that it is enough to ask whether it is another one.
    const same = list.ready && ((await storage.list(key)).items.find((i) => i.key === key)?.updated_at ?? null) === stamp;
    const entry = same || stamp !== before ? null : await storage.entry(key);
    looked = clock();
    // (When a save came in between, that is the newest.)
    if (entry && stamp === before) {
      take(entry);
      list.ready = true;
    }
    // (Also what couldn't be saved while the storage was full: there may be room again.)
    if (list.ready && list.pending && !timer && !saving) later(0);
  }

  /** Put what the server has together with what is here. */
  function take({ value: stored, updated_at }) {
    stamp = updated_at ?? null;
    const known = opened(stored);
    const begun = stored ? time(stored.since) : null;
    const changed = [];
    // The person deleted this in the settings, or the board on another device: only what is new here is left of it.
    if (since != null && (begun == null || Math.abs(begun - since) > MEANWHILE)) {
      for (const [id, m] of [...mine]) {
        if (unsent([id, m]) || m.value?.waits) continue;
        mine.delete(id);
        if (m.value) changed.push(id);
      }
    }
    since = begun;
    for (const [id, m] of known) {
      const here = mine.get(id);
      // (What this device sent itself, without ever hearing that it arrived, is no change of another one.)
      const both = here?.value && m.value && theirs.get(id)?.value && unsent([id, here]) && m.at !== theirs.get(id).at && !own.has(`${id} ${m.at}`);
      if (both) {
        const [first, last] = here.at < m.at ? [here, m] : [m, here];
        const value = onto(last.value, theirs.get(id).value, first.value);
        if (value === here.value) continue;
        if (value !== m.value) mine.set(id, { at: Math.max(here.at, m.at) + 1, value });
        else mine.set(id, m);
        changed.push(id);
      } else if (!here || here.at < m.at) {
        mine.set(id, m);
        if (m.value || here?.value) changed.push(id);
      }
    }
    theirs = known;
    if (changed.length) onChange(changed);
  }

  async function save(blindly) {
    try {
      if (!list.ready) await list.look();
      if (closed) return;
      for (let turn = 0; !closed && list.pending; turn++) {
        try {
          await send(blindly && !turn);
          break;
        } catch (e) {
          if (e?.code !== 'conflict' || turn === 4) throw e;
          take(e.data);
          own.clear();
        }
      }
      tries = 0;
      onState(null);
      if (list.pending) later(APART);
    } catch (e) {
      onState(e);
      // (Full storage doesn't get better by itself: the next change tries again.)
      if (e?.code !== 'storage_full') later(RETRY[Math.min(tries, RETRY.length - 1)]);
      tries++;
    }
  }
  async function send(blindly) {
    const sent = [...mine].filter(([, m]) => !m.value?.waits);
    const old = clock() - REMEMBER;
    const begun = since ?? clock();
    const value = {
      v: 1,
      since: begun,
      kept: Object.fromEntries(sent.filter(([, m]) => m.value).map(([id, m]) => [id, { ...m.value, at: m.at }])),
      gone: Object.fromEntries(sent.filter(([, m]) => !m.value && m.at > old).map(([id, m]) => [id, m.at])),
    };
    saved = clock();
    onWay = new Map(sent.map(([id, m]) => [id, m.at]));
    const news = sent.filter(unsent);
    const { updated_at } = await storage.set(key, value, blindly ? {} : { updatedAt: stamp }).catch((e) => {
      if (e?.code !== 'conflict') for (const [id, m] of news) own.add(`${id} ${m.at}`);
      throw e;
    });
    own.clear();
    since = begun;
    stamp = updated_at;
    looked = Math.max(looked, saved);
    theirs = new Map(sent);
  }
  return list;
}

/** A short name that nothing else has. */
export function newId(random = Math.random) {
  let out = '';
  while (out.length < 9) out += Math.floor(random() * 36).toString(36);
  return out;
}
