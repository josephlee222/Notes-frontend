// The module's own data: `data.glasses += 1` is all it takes. The screen follows, and it is saved: for the person on all their devices
// (storage), in the code block's text (so that it belongs to the note), or only while the module is open.
//
// A field: { kind, start, keep?, fields?, daily? }
//   kind    'number', 'text', 'yesno', 'date', 'list' (of texts or numbers) or 'records' (things with fields of their own)
//   start   what it is at first
//   keep    'person' (the default), 'block' or 'open'
//   daily   it is as at first again each day
import { changesTo, daysBetween, kept, mergeFields, onNewDay, retrying, today } from 'notes-kit';
import { block, context, storage as appStorage } from 'notes-sdk';
import { isPlain, readBlock, writeBlock } from './blockText.js';
import { DAY, KEY } from './keys.js';
import { into, mergeLists } from './lists.js';

const WRITE_AFTER = 300;
// (Waiting doesn't help with these: then it goes on with what it starts with, and nothing is kept.)
const FINAL = new Set(['consent_needed', 'unknown_method']);

let fields = {};
let begun = false; // they are known
let values = {};
let store = null; // what is kept for the person
let putting = false; // it gets something of ours at this moment
let again = null; // reads it, and once more after a while as long as that fails
let changes = null; // to the block's text
let writing = 0;
let seen = ''; // the block's text as last read
const typed = new Set(); // the fields that changed here since something was last written there
const touched = new Set(); // the fields that changed since the last telling
const unsaved = new Set(); // those of them that have to be kept
const listeners = new Set();
const dayListeners = new Set();
const raws = new WeakMap(); // proxy -> what it stands for
const proxies = new WeakMap(); // and the other way
const homes = new WeakMap(); // a list or a thing -> the field that it is in
export const problems = { storage: null, block: null }; // why something isn't saved

const keepOf = (name) => fields[name].keep || 'person';
const copy = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
export const newId = () => Math.random().toString(36).slice(2, 10);
/** What a value is without the watching around it, to send or keep it somewhere. */
export const plain = copy;
/** The same without what watches it, however deep: data.books = data.books.filter(…) gives a new list of watched things. */
function bare(v) {
  if (raws.has(v)) return raws.get(v);
  if (Array.isArray(v)) return v.some((item) => bare(item) !== item) ? v.map(bare) : v;
  if (!isPlain(v)) return v;
  return Object.values(v).some((item) => bare(item) !== item) ? Object.fromEntries(Object.entries(v).map(([key, item]) => [key, bare(item)])) : v;
}

// (Every change goes through here, however deep: that is what makes the screen follow.)
function watched(value, name) {
  if (!Array.isArray(value) && !isPlain(value)) return value;
  if (raws.has(value)) return value;
  homes.set(value, name);
  let proxy = proxies.get(value);
  if (!proxy) {
    proxy = new Proxy(value, {
      get: (target, key, self) => watched(Reflect.get(target, key, self), homes.get(target)),
      set(target, key, next) {
        const home = homes.get(target);
        let what = bare(next);
        // (Things in a list can be told apart, so that what two devices do to them goes together, and the right one moves on the screen.)
        if (Array.isArray(target) && target === values[home] && fields[home]?.kind === 'records' && isPlain(what) && what.id == null) what = filled({ id: newId(), ...what }, home);
        if (Object.is(target[key], what) && key !== 'length') return true;
        target[key] = what;
        touch(home);
        return true;
      },
      deleteProperty(target, key) {
        delete target[key];
        touch(homes.get(target));
        return true;
      },
    });
    proxies.set(value, proxy);
    raws.set(proxy, value);
  }
  return proxy;
}
/**
 * A thing that was put from one list into another belongs to that one from now on, whoever still holds on to it. One that is in both is two things: changing the one
 * leaves the other alone, as it does once they were kept and read again.
 */
function settle(name) {
  const own = (value, isThere) => {
    if (!value || typeof value !== 'object') return value;
    const home = homes.get(value) ?? name;
    if (home !== name && isThere(values[home])) return copy(value);
    homes.set(value, name);
    return value;
  };
  const value = own(values[name], (other) => other === values[name]);
  values[name] = value;
  if (Array.isArray(value)) value.forEach((item, i) => (value[i] = own(item, (other) => Array.isArray(other) && other.includes(item))));
  if (fields[name].kind === 'records' && Array.isArray(value)) value.forEach((item) => isPlain(item) && filled(item, name));
}

function unknown(name) {
  // (A screen's file is read before the module starts.)
  if (!begun) return new TypeError(`The data isn't there yet at the top of a file. Use "${String(name)}" in something that runs later, such as when.opens()`);
  return new TypeError(`There is no data called "${String(name)}". Its names are ${Object.keys(fields).join(', ') || 'still missing: add one first'}`);
}
/** All of the module's data by name. Read and change it like any object: the screen and what is kept follow. */
export const data = new Proxy(
  {},
  {
    get: (_, name) => (typeof name === 'symbol' ? undefined : watched(values[name], name)),
    set(_, name, next) {
      if (!Object.hasOwn(fields, name)) throw unknown(name);
      const what = withIds(bare(next), name);
      if (Object.is(values[name], what)) return true;
      values[name] = what;
      touch(name);
      return true;
    },
    has: (_, name) => Object.hasOwn(fields, name),
    ownKeys: () => Object.keys(fields),
    getOwnPropertyDescriptor: (_, name) => (Object.hasOwn(fields, name) ? { enumerable: true, configurable: true, value: watched(values[name], name) } : undefined),
    deleteProperty() {
      throw new TypeError('Data can be emptied, not deleted');
    },
  },
);
const withIds = (value, name, next = newId) => (fields[name].kind === 'records' && Array.isArray(value) ? value.map((v) => (isPlain(v) && v.id == null ? filled({ id: next(), ...v }, name) : v)) : value);
/** A thing with every field that the things of this list have. One may come from before there was this field, or code left it out: item.count += 1 has to work with it. */
function filled(thing, name) {
  for (const [key, one] of Object.entries(fields[name]?.fields || {})) if (thing[key] === undefined) thing[key] = copy(one?.start) ?? EMPTY[one?.kind]?.() ?? null;
  return thing;
}
/** Things that were written down without an id, as in the text of a block: numbered, so that they are the same ones each time they are read, and on every device. */
function numbered(value, name) {
  const taken = new Set(Array.isArray(value) ? value.map((v) => String(v?.id)) : []);
  let n = 0;
  const all = withIds(value, name, () => {
    do n++;
    while (taken.has(`s${n}`));
    return `s${n}`;
  });
  return fields[name].kind === 'records' && Array.isArray(all) ? all.map((v) => (isPlain(v) ? filled(v, name) : v)) : all;
}
const startOf = (name) => numbered(copy(fields[name].start) ?? EMPTY[fields[name].kind]?.() ?? null, name);
const EMPTY = { number: () => 0, text: () => '', yesno: () => false, date: () => '', list: () => [], records: () => [] };
/** Whether a value can be of this kind: where the module's version before had a number, there may be a list now. */
const fits = (value, kind) => (kind === 'list' ? Array.isArray(value) : kind === 'records' ? Array.isArray(value) && value.every(isPlain) : !value || typeof value !== 'object');
/** What was a number and is a text now, or the other way: "5" + 1 would be "51". */
const asKind = (value, kind) => (kind === 'number' && typeof value === 'string' ? (value.trim() && Number.isFinite(+value) ? +value : 0) : kind === 'text' && typeof value === 'number' ? String(value) : value);
/** What was kept for a field, as its kind is now: its things have every field. Nothing when it doesn't fit at all. */
function fromBefore(value, name) {
  const { kind, fields: own } = fields[name];
  if (value === undefined || !fits(value, kind)) return undefined;
  if (kind !== 'records') return asKind(copy(value), kind);
  return copy(value).map((thing) => {
    for (const [key, one] of Object.entries(own || {})) if (Object.hasOwn(thing, key)) thing[key] = asKind(thing[key], one?.kind);
    return filled(thing, name);
  });
}
/** This field is something else now, from where it is kept. */
function take(name, now) {
  if (whyNot(values[name]) || JSON.stringify(now) === JSON.stringify(values[name])) return;
  values[name] = into(values[name], now);
  touch(name, false);
}

/** Put a field back to what it is at first. */
export const reset = (name) => {
  if (!Object.hasOwn(fields, name)) throw unknown(name);
  data[name] = startOf(name);
};

let telling = false;
function touch(name, save = true) {
  touched.add(name);
  if (save) unsaved.add(name);
  if (telling) return;
  telling = true;
  queueMicrotask(() => {
    telling = false;
    keep();
    const names = [...touched];
    touched.clear();
    listeners.forEach((fn) => fn(names));
  });
}
/** Run fn(names) after data changed, here or somewhere else. */
export const onData = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
/** Run fn(day, before) when a new day began since the module was last used, or while it is open. */
export const onDay = (fn) => dayListeners.add(fn);

// ---- Kept for the person ----

const personal = () => Object.keys(fields).filter((name) => keepOf(name) === 'person');
/** Two devices changed the same value: of things in a list, each one goes the way of whoever changed it. */
export function mergeData(...all) {
  // (A field that things got since then is no change that somebody made.)
  const [mine, theirs, before] = all.map((values) => values && Object.fromEntries(Object.entries(values).map(([name, value]) => [name, (Object.hasOwn(fields, name) ? fromBefore(value, name) : undefined) ?? value])));
  const out = mergeFields(mine, theirs, before);
  for (const [name, list] of Object.entries(out)) {
    if (!Array.isArray(list) || !Array.isArray(mine?.[name]) || !Array.isArray(theirs?.[name])) continue;
    const was = before?.[name] ?? (fields[name] && startOf(name)); // (not kept yet: then it was as it starts)
    out[name] = mergeLists(mine[name], theirs[name], Array.isArray(was) ? was : []);
  }
  // (For one of them a new day had begun. What the other one still did to yesterday's is over.)
  const [day, other] = [mine?.[DAY], theirs?.[DAY]];
  if (day && other && day !== other) {
    const newer = day > other ? mine : theirs;
    out[DAY] = newer[DAY];
    for (const name of daily()) if (Object.hasOwn(newer, name)) out[name] = newer[name];
  }
  return out;
}
/** Why a value can't be kept, if so: a thing that has itself in it, say. The rest goes on. */
function whyNot(value) {
  try {
    copy(value);
    return null;
  } catch (error) {
    return error;
  }
}
/** What changed goes to where it is kept, all at once: code that goes through a long list changes it a thousand times. */
function keep() {
  const names = [...unsaved].filter((name) => {
    const error = fields[name] && whyNot(values[name]);
    if (error) console.error(`data.${name} can't be kept`, error);
    return fields[name] && !error;
  });
  unsaved.clear();
  names.forEach(settle);
  const mine = names.filter((name) => keepOf(name) === 'person');
  if (mine.length && store) {
    putting = true;
    store.set((all) => ({ ...all, ...Object.fromEntries(mine.map((name) => [name, copy(values[name])])) }));
    putting = false;
  }
  const there = names.filter((name) => keepOf(name) === 'block');
  there.forEach((name) => typed.add(name));
  if (there.length) keepInBlock();
}
function takeFromStore() {
  if (unsaved.size) keep();
  for (const name of personal()) {
    const now = Object.hasOwn(store.value, name) ? fromBefore(store.value[name], name) : undefined;
    take(name, now === undefined ? startOf(name) : now);
  }
}
const daily = () => Object.keys(fields).filter((name) => fields[name].daily);
/** Whether it is a new day since this one. Not where it is still the day before, as on a second device in a country west of here: the two would start afresh in turns. */
const isNewDay = (day, before) => ![0, -1].includes(daysBetween(before, day));
async function lookAtDay(day = today()) {
  const before = store ? store.value[DAY] : day;
  if (before === day || (before && !isNewDay(day, before))) return;
  if (before) dayListeners.forEach((fn) => fn(day, before));
  // (After what the module does with yesterday's: it may want to keep it.)
  if (before) daily().forEach(reset);
  if (daily().length || dayListeners.size) store.set((all) => ({ ...all, [DAY]: day }));
}

// ---- Kept in the block ----

const inBlock = () => Object.keys(fields).filter((name) => keepOf(name) === 'block');
function keepInBlock() {
  if (!changes) return;
  clearTimeout(writing);
  block.draft('…', blockText());
  writing = setTimeout(writeNow, WRITE_AFTER);
}
/** What is typed here and isn't in the text of the block yet: only those lines of it are ours to write. */
function mineInBlock() {
  const was = readBlock(seen, fields);
  const isNew = (name) => JSON.stringify(values[name]) !== JSON.stringify(name in was ? numbered(was[name], name) : startOf(name));
  return Object.fromEntries([...typed].filter((name) => isNew(name) || isOnItsWay(name)).map((name) => [name, copy(values[name])]));
}
const isOnItsWay = (name) => !!changes?.waiting.some(({ mine }) => name in mine);
const blockText = () => writeBlock(changes.text(), mineInBlock(), fields);
function writeNow() {
  const mine = mineInBlock();
  writing = 0;
  typed.clear();
  if (Object.keys(mine).length) changes.make({ mine, edit: (code) => writeBlock(code, mine, fields) });
  else if (!changes.waiting.length) block.draft(''); // (it is as it was again)
}
/** The block has this text now. */
export function takeBlock(code) {
  if (!inBlock().length) return;
  seen = code ?? '';
  changes?.heard();
  const found = readBlock(seen, fields);
  for (const name of inBlock()) {
    // (What is changed here comes first: it is put into the newer text.)
    if (!typed.has(name) && !unsaved.has(name) && !isOnItsWay(name)) take(name, name in found ? numbered(found[name], name) : startOf(name));
  }
}

/** Whether a field, or a thing that is in one, can be changed here: not in a block of a note that is only being read. */
export function canChange(what) {
  const name = typeof what === 'string' ? what : homes.get(raws.get(what));
  return !Object.hasOwn(fields, name ?? '') || keepOf(name) !== 'block' || !!context().editable;
}
/** Whether a thing is still in the data, however deep. (One that never was in it can't be gone.) */
export function isThere(thing) {
  const own = raws.get(thing);
  const has = (value) => value === own || (!!value && typeof value === 'object' && Object.values(value).some(has));
  return !own || has(values[homes.get(own)]);
}
/** What is known about a field, or nothing. */
export const fieldOf = (name) => (Object.hasOwn(fields, name) ? fields[name] : undefined);

/** Begin with these fields, each as it is at first: what the canvas of the maker shows, too. */
export function begin(all) {
  fields = all || {};
  begun = true;
  values = {};
  for (const name of Object.keys(fields)) values[name] = startOf(name);
}
/** Try again to read what is kept, now. */
export const readAgain = () => again?.();
/** Read what is kept. told(): something changed about reading or saving. Resolves when everything is there: never with less than that, or what is kept would be written over. */
export async function load({ isBlock = false, told = () => {} } = {}) {
  if (isBlock && inBlock().length) {
    changes = changesTo({
      read: () => context().code ?? '',
      write: (code) => block.update(code),
      // (Somebody else may have changed another line of it meanwhile.)
      saved: () => ((problems.block = null), block.draft(''), takeBlock(context().code), told()),
      lost: (_, error) => ((problems.block = error), block.draft(''), takeBlock(context().code), told()),
    });
    takeBlock(context().code);
  }
  if (!personal().length && !dayListeners.size) return;
  store = kept(KEY, {}, { merge: mergeData, store: appStorage });
  store.onChange(() => {
    if (store.ready && !putting) takeFromStore();
    if (problems.storage !== store.error) {
      problems.storage = store.error;
      told();
    }
  });
  await new Promise((resolve) => {
    again = retrying(store.load, {
      onChange() {
        if (again.error && !FINAL.has(again.error.code)) return;
        again.stop();
        again = null;
        resolve();
      },
    });
    again();
  });
  takeFromStore();
  // (As if it were the same day when it can't be read: nothing may be reset then.)
  if (store.ready) await lookAtDay();
  onNewDay(async (day) => {
    await store.load().catch(() => {});
    if (store.ready) lookAtDay(day);
  });
}

/** storage of the SDK, which also takes the module's data as it is: storage.set('copy', data.books). */
export const storage = { ...appStorage, set: (key, value, options) => appStorage.set(key, bare(value), options) };
