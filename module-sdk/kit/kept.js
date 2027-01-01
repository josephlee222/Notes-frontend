// One value of your module, kept with the SDK's storage: the same on all the person's devices. It shows at once, is sent a moment after the
// last change, and again when that failed; and when another device changed it meanwhile, the two are put together.
import { storage } from '../notes-sdk.js';

const RETRY = [2_000, 5_000, 15_000, 30_000];
// Older than this, it is read again when the person comes back to the page.
const STALE = 15_000;
// These don't get better by themselves: the next change tries again.
const FINAL = new Set(['storage_full', 'consent_needed', 'unknown_method', '-32600']);

const isPlain = (v) => !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copy = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

// An emoji that was cut in two, as by text.slice(0, 20), leaves half a character. The server keeps nothing with one in it, so all that goes with it would never be saved.
const HALF = /\p{Surrogate}/gu;
const whole = (v) => (typeof v === 'string' ? v.replace(HALF, '\ufffd') : Array.isArray(v) ? v.map(whole) : isPlain(v) ? Object.fromEntries(Object.entries(v).map(([key, one]) => [whole(key), whole(one)])) : v);
/** A value as it can be kept. (Written out, such a half is "\ud83d", and every whole character is itself.) */
const keepable = (value) => (/\\ud[89a-f]/i.test(JSON.stringify(value) ?? '') ? whole(value) : value);

/** What two devices made of the same value: of an object, each field from the one that changed it. Of anything else, mine. */
export function mergeFields(mine, theirs, before) {
  if (!isPlain(mine) || !isPlain(theirs)) return mine;
  const was = isPlain(before) ? before : {};
  const out = {};
  for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const from = same(mine[key], was[key]) ? theirs : mine;
    if (key in from) out[key] = from[key];
  }
  return out;
}

/**
 * const settings = kept('settings', { sound: true }); await settings.load(); settings.value.sound; settings.set({ sound: false });
 *   value           what it is now: the fallback until it was read, and when nothing is kept
 *   ready           whether it was read
 *   error           why it couldn't be read or saved last, or null. trouble() has words for it
 *   saving          whether something isn't on the server yet
 *   load()          read it, or read it again. Rejects when that fails
 *   set(next)       change it: set((now) => ({ ...now, sound: false })) from what it is, or set(value) as it is given. Of an object, give
 *                   all fields
 *   flush()         save now instead of in a moment
 *   onChange(fn)    runs fn whenever any of these changes. Gives a function that stops it
 *   state           { value, ready, error, saving } as one object, a new one after each change
 * merge(mine, theirs, before): puts the two together when both changed (before: what it was before that). delay: how long after the last change
 * it is saved, in ms.
 */
export function kept(key, fallback, { merge = mergeFields, delay = 600, store = storage, page = globalThis.window } = {}) {
  const listeners = new Set();
  // (Copies, as the value may be changed in place: then it would no longer differ from what it was.)
  const nothing = copy(fallback);
  let base = nothing; // what the server has, as far as is known
  let unheard = []; // what was sent since then and has no answer: one of these may have arrived
  let stamp; // the updated_at of `base`; null when nothing is kept, undefined before it was read
  let readAt = 0;
  let dirty = false;
  let sending = null;
  let timer = 0;
  let tries = 0;
  let reading = null;
  let saves = 0; // how many were begun

  const it = {
    value: fallback,
    ready: false,
    error: null,
    saving: false,
    state: { value: fallback, ready: false, error: null, saving: false },
    load: () => load(),
    set(next) {
      it.value = typeof next === 'function' ? next(it.value) : next;
      if (!it.saving || FINAL.has(it.error?.code)) it.error = null; // (that was about reading it, or what was there before this)
      dirty = true;
      tries = 0;
      later(delay);
      tell();
    },
    flush() {
      clearTimeout(timer);
      timer = 0;
      if (!dirty) return sending || Promise.resolve();
      if (!it.ready) return load().catch(() => {}); // (there is nothing yet to put it together with. It goes on with it)
      return sending ? sending.then(it.flush) : send({ updatedAt: stamp }); // (what was changed while it was being saved goes after it)
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  const load = (quietly) => (reading ||= read(quietly).finally(() => (reading = null)));
  function tell() {
    it.saving = dirty || !!sending;
    it.state = { value: it.value, ready: it.ready, error: it.error, saving: it.saving };
    for (const fn of [...listeners]) {
      try {
        fn(it);
      } catch (e) {
        console.error(e); // (a page that can't be drawn must not keep this from being saved)
      }
    }
  }
  function later(ms) {
    clearTimeout(timer);
    timer = setTimeout(it.flush, ms);
  }
  const again = ({ code }) => FINAL.has(code) || later(RETRY[Math.min(tries++, RETRY.length - 1)]);
  /** Take in what the server has, with what was changed here: since that was known, and since each of those that may have arrived. */
  function take(value, at) {
    const theirs = at ? value : copy(nothing);
    it.value = dirty ? [base, ...unheard].reduce((now, was) => merge(it.value, now, was), theirs) : theirs;
    base = copy(theirs);
    unheard = [];
    if (dirty && same(it.value, base)) dirty = false;
    stamp = at ?? null;
    readAt = Date.now();
  }
  async function read(quietly) {
    try {
      while (sending) await sending;
      const asked = saves;
      const entry = await store.entry(key);
      // (Something was saved meanwhile: then this may be from before that.)
      if (saves === asked && (!it.ready || entry.updated_at !== stamp)) take(entry.value, entry.updated_at);
      readAt = Date.now();
      it.ready = true;
      it.error = null;
      if (dirty && !timer) later(0);
    } catch (e) {
      if (!quietly) it.error = e;
      if (dirty) again(e);
      throw e;
    } finally {
      tell();
    }
  }
  /** over: { updatedAt } of what it may take the place of, or {} for whatever is there. */
  function send(over) {
    let sent;
    dirty = false;
    saves++;
    const answer = (async () => {
      unheard.push((sent = keepable(copy(it.value))));
      return store.set(key, sent, over);
    })();
    // (In turn, when there is one on its way already.)
    const mine = Promise.allSettled([sending, answer])
      .then(([, { value, reason: error }]) => {
        if (!error) {
          stamp = value.updated_at;
          base = sent;
          unheard = unheard.slice(unheard.indexOf(sent) + 1);
          readAt = Date.now();
          tries = 0;
          it.error = null;
          return;
        }
        dirty = true;
        if (sending !== mine) return; // (the last words went after it: the answer to those tells more)
        if (error.code === 'conflict') {
          take(error.data.value, error.data.updated_at);
          if (dirty) later(0);
          return;
        }
        // (Not without an end, for whoever goes on for hours without a connection. The first may have arrived before it was gone, or one of the last.)
        if (unheard.length > 20) unheard.splice(1, 1);
        it.error = error;
        again(error);
      })
      .finally(() => {
        if (sending === mine) sending = null;
        tell();
      });
    sending = mine;
    tell();
    return mine;
  }

  // The last words when the page goes. (When something is on its way already, its updated_at isn't known here yet, and it was compared with what the server
  // has: so this one goes without.)
  page?.addEventListener('pagehide', () => dirty && it.ready && send(sending ? {} : { updatedAt: stamp }));
  page?.document?.addEventListener('visibilitychange', () => {
    // (A phone may end a page that is out of sight without a word.)
    if (page.document.visibilityState !== 'visible') it.flush();
    // (Without a word when that fails: what there is still shows, and nothing is unsaved.)
    else if (it.ready && !dirty && Date.now() - readAt > STALE) load(true).catch(() => {});
  });
  return it;
}
