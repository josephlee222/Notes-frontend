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
  let base = fallback; // what the server has, as far as is known
  let stamp; // its updated_at; null when nothing is kept, undefined before it was read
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
    load: () => (reading ||= read().finally(() => (reading = null))),
    set(next) {
      it.value = typeof next === 'function' ? next(it.value) : next;
      dirty = true;
      tries = 0;
      // (Before it was read there is nothing to put it together with: load() goes on with it.)
      if (it.ready) later(delay);
      tell();
    },
    flush() {
      clearTimeout(timer);
      timer = 0;
      if (!dirty || !it.ready) return sending || Promise.resolve();
      return sending ? sending.then(it.flush) : (sending = send().finally(sent)); // (what was changed while it was being saved goes after it)
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  function tell() {
    it.saving = dirty || !!sending;
    it.state = { value: it.value, ready: it.ready, error: it.error, saving: it.saving };
    listeners.forEach((fn) => fn(it));
  }
  function later(ms) {
    clearTimeout(timer);
    timer = setTimeout(it.flush, ms);
  }
  /** Take in what the server has, with what was changed here. */
  function take(value, at) {
    const theirs = at ? value : fallback;
    it.value = dirty ? merge(it.value, theirs, base) : theirs;
    if (dirty && same(it.value, theirs)) dirty = false;
    base = theirs;
    stamp = at ?? null;
    readAt = Date.now();
  }
  async function read() {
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
      it.error = e;
      throw e;
    } finally {
      tell();
    }
  }
  async function send() {
    const mine = keepable(it.value);
    dirty = false;
    saves++;
    tell();
    try {
      stamp = (await store.set(key, mine, { updatedAt: stamp })).updated_at;
      base = mine;
      readAt = Date.now();
      tries = 0;
      it.error = null;
    } catch (e) {
      dirty = true;
      if (e.code === 'conflict') {
        take(e.data.value, e.data.updated_at);
        if (dirty) later(0);
      } else {
        it.error = e;
        if (!FINAL.has(e.code)) later(RETRY[Math.min(tries++, RETRY.length - 1)]);
      }
    }
  }
  function sent() {
    sending = null;
    tell();
  }

  // The last words when the page goes. (When something is on its way already, its updated_at isn't known here yet, and it was compared with what the server
  // has: so this one goes without.)
  page?.addEventListener('pagehide', () => {
    if (!dirty || !it.ready) return;
    clearTimeout(timer);
    store.set(key, keepable(it.value), sending ? {} : { updatedAt: stamp }).catch(() => {});
  });
  page?.document?.addEventListener('visibilitychange', () => {
    if (page.document.visibilityState === 'visible' && it.ready && !dirty && Date.now() - readAt > STALE) it.load().catch(() => {});
  });
  return it;
}
