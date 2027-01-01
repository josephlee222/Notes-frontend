// The module's own data: `data.glasses += 1` is all it takes. The screen follows, and it is saved: for the person on all their devices
// (storage), in the code block's text (so that it belongs to the note), or only while the module is open.
//
// A field: { kind, start, keep?, fields?, daily? }
//   kind    'number', 'text', 'yesno', 'date', 'list' (of texts or numbers) or 'records' (things with fields of their own)
//   start   what it is at first
//   keep    'person' (the default), 'block' or 'open'
//   daily   it is as at first again each day
import { changesTo, kept, mergeFields, onNewDay, today } from 'notes-kit';
import { block, context, storage as appStorage } from 'notes-sdk';

const KEY = '$data'; // what all of it is kept under, so that the module's own code can keep things of its own, too
const DAY = '$day'; // (the day that the daily ones are of)
const WRITE_AFTER = 300;

let fields = {};
let values = {};
let store = null; // what is kept for the person
let changes = null; // to the block's text
let writing = 0;
let seen = ''; // the block's text as last read
const touched = new Set(); // the fields that changed since the last telling
const listeners = new Set();
const dayListeners = new Set();
const raws = new WeakMap(); // proxy -> what it stands for
const proxies = new WeakMap(); // and the other way
export const problems = { storage: null, block: null }; // why something isn't saved

const keepOf = (name) => fields[name].keep || 'person';
const isPlain = (v) => !!v && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v));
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
  let proxy = proxies.get(value);
  if (!proxy) {
    proxy = new Proxy(value, {
      get: (target, key, self) => watched(Reflect.get(target, key, self), name),
      set(target, key, next) {
        let what = bare(next);
        // (Things in a list can be told apart, so that what two devices do to them goes together, and the right one moves on the screen.)
        if (Array.isArray(target) && target === values[name] && fields[name]?.kind === 'records' && isPlain(what) && what.id == null) what = { id: newId(), ...what };
        if (Object.is(target[key], what) && key !== 'length') return true;
        target[key] = what;
        touch(name);
        return true;
      },
      deleteProperty(target, key) {
        delete target[key];
        touch(name);
        return true;
      },
    });
    proxies.set(value, proxy);
    raws.set(proxy, value);
  }
  return proxy;
}

function unknown(name) {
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
const withIds = (value, name) => (fields[name].kind === 'records' && Array.isArray(value) ? value.map((v) => (isPlain(v) && v.id == null ? { id: newId(), ...v } : v)) : value);
const startOf = (name) => withIds(copy(fields[name].start) ?? EMPTY[fields[name].kind]?.() ?? null, name);
const EMPTY = { number: () => 0, text: () => '', yesno: () => false, date: () => '', list: () => [], records: () => [] };

/** Put a field back to what it is at first. */
export const reset = (name) => {
  if (!Object.hasOwn(fields, name)) throw unknown(name);
  data[name] = startOf(name);
};

let telling = false;
function touch(name, save = true) {
  touched.add(name);
  if (save) keep(name);
  if (telling) return;
  telling = true;
  queueMicrotask(() => {
    telling = false;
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
export function mergeData(mine, theirs, before) {
  const out = mergeFields(mine, theirs, before);
  for (const [name, list] of Object.entries(out)) if (Array.isArray(list) && Array.isArray(mine?.[name]) && Array.isArray(theirs?.[name])) out[name] = mergeLists(mine[name], theirs[name], before?.[name] || []);
  return out;
}
const keyOf = (item) => (isPlain(item) && item.id != null ? `#${item.id}` : JSON.stringify(item));
function mergeLists(mine, theirs, before) {
  const says = (list) => JSON.stringify(list);
  if (says(mine) === says(before)) return theirs;
  if (says(theirs) === says(before) || says(mine) === says(theirs)) return mine;
  const of = (list) => new Map(list.map((item) => [keyOf(item), item]));
  const [was, other] = [of(before), of(theirs)];
  const result = [];
  for (const item of mine) {
    const key = keyOf(item);
    if (!was.has(key) || isPlain(item)) {
      if (was.has(key) && !other.has(key)) continue; // (it was taken away there)
      result.push(isPlain(item) && other.has(key) ? mergeFields(item, other.get(key), was.get(key)) : item);
    } else if (other.has(key)) result.push(item);
  }
  const have = new Set([...result.map(keyOf), ...before.map(keyOf)]);
  return [...result, ...theirs.filter((item) => !have.has(keyOf(item)))];
}
function keep(name) {
  if (!fields[name]) return;
  if (keepOf(name) === 'person') store?.set((all) => ({ ...all, [name]: copy(values[name]) }));
  else if (keepOf(name) === 'block') keepInBlock();
}
function takeFromStore() {
  for (const name of personal()) {
    const now = Object.hasOwn(store.value, name) ? store.value[name] : startOf(name);
    if (JSON.stringify(now) === JSON.stringify(values[name])) continue;
    values[name] = copy(now);
    touch(name, false);
  }
}
async function lookAtDay(day = today()) {
  const before = store ? store.value[DAY] : day;
  if (before === day) return;
  const daily = Object.keys(fields).filter((name) => fields[name].daily);
  if (before) dayListeners.forEach((fn) => fn(day, before));
  // (After what the module does with yesterday's: it may want to keep it.)
  if (before) daily.forEach(reset);
  if (daily.length || dayListeners.size) store.set((all) => ({ ...all, [DAY]: day }));
}

// ---- Kept in the block: a line for each, "goal: 8" ----

const inBlock = () => Object.keys(fields).filter((name) => keepOf(name) === 'block');
const LINE = /^([\p{L}_$][\p{L}\p{N}_$]*)\s*:\s?(.*)$/u;
/** What a line says, as a value of this kind. */
export function readValue(text, kind) {
  const value = text.trim();
  if (kind === 'number') return Number.isFinite(+value) ? +value : 0;
  if (kind === 'yesno') return /^(yes|true|1)$/i.test(value);
  if (kind === 'list' || kind === 'records' || /^"(?:[^"\\]|\\.)*"$/.test(value)) {
    try {
      return JSON.parse(value);
    } catch {
      return kind === 'list' ? value.split(',').map((v) => v.trim()).filter(Boolean) : kind === 'records' ? [] : value;
    }
  }
  return value;
}
/** A value as what stands after the colon. */
export function writeValue(value, kind) {
  if (kind === 'yesno') return value ? 'yes' : 'no';
  if (value && typeof value === 'object') return JSON.stringify(value);
  const text = String(value ?? '');
  return /[\n\r]|^\s|\s$|^"/.test(text) ? JSON.stringify(text) : text;
}
/** The fields in the text of a block: { goal: 8 }. */
export function readBlock(code, all) {
  const found = {};
  for (const line of String(code ?? '').split('\n')) {
    const [, name, text] = LINE.exec(line) || [];
    if (name && Object.hasOwn(all, name) && !(name in found)) found[name] = readValue(text, all[name].kind);
  }
  return found;
}
/** The text with these fields in it, and every other line as it was. */
export function writeBlock(code, now, all) {
  const left = new Map(Object.entries(now));
  const lines = String(code ?? '').split('\n').map((line) => {
    const [, name] = LINE.exec(line) || [];
    if (!left.has(name)) return line;
    const value = left.get(name);
    left.delete(name);
    return `${name}: ${writeValue(value, all[name].kind)}`;
  });
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  return [...lines, ...[...left].map(([name, value]) => `${name}: ${writeValue(value, all[name].kind)}`)].join('\n');
}
function keepInBlock() {
  if (!changes) return;
  clearTimeout(writing);
  block.draft('…', blockText());
  writing = setTimeout(writeNow, WRITE_AFTER);
}
const blockText = () => writeBlock(changes.text(), Object.fromEntries(inBlock().map((name) => [name, values[name]])), fields);
function writeNow() {
  const was = readBlock(seen, fields);
  const mine = Object.fromEntries(inBlock().filter((name) => JSON.stringify(values[name]) !== JSON.stringify(was[name] ?? startOf(name))).map((name) => [name, copy(values[name])]));
  writing = 0;
  if (Object.keys(mine).length) changes.make({ edit: (code) => writeBlock(code, mine, fields) });
}
/** The block has this text now. */
export function takeBlock(code) {
  if (!inBlock().length) return;
  seen = code ?? '';
  changes?.heard();
  if (writing || changes?.waiting.length) return; // (what is typed here comes first; it is put into the newer text)
  const found = readBlock(seen, fields);
  for (const name of inBlock()) {
    const now = name in found ? withIds(found[name], name) : startOf(name);
    if (JSON.stringify(now) === JSON.stringify(values[name])) continue;
    values[name] = now;
    touch(name, false);
  }
}

/** Whether this field can be changed here: not one in a block of a note that is only being read. */
export const canChange = (name) => !fields[name] || keepOf(name) !== 'block' || !!context().editable;
/** What is known about a field, or nothing. */
export const fieldOf = (name) => (Object.hasOwn(fields, name) ? fields[name] : undefined);

/** Begin with these fields, each as it is at first: what the canvas of the maker shows, too. */
export function begin(all) {
  fields = all || {};
  values = {};
  for (const name of Object.keys(fields)) values[name] = startOf(name);
}
/** Read what is kept. told(): something changed about saving. Resolves when everything is there. */
export async function load({ isBlock = false, told = () => {} } = {}) {
  if (isBlock && inBlock().length) {
    changes = changesTo({
      read: () => context().code ?? '',
      write: (code) => block.update(code),
      saved: () => ((problems.block = null), block.draft(''), told()),
      lost: (_, error) => ((problems.block = error), block.draft(''), takeBlock(context().code), told()),
    });
    takeBlock(context().code);
  }
  if (!personal().length && !dayListeners.size) return;
  store = kept(KEY, {}, { merge: mergeData, store: appStorage });
  store.onChange(() => {
    if (store.ready) takeFromStore();
    if (problems.storage !== store.error) {
      problems.storage = store.error;
      told();
    }
  });
  await store.load().catch(() => {});
  takeFromStore();
  // (As if it were the same day when it couldn't be read: nothing may be reset then.)
  if (store.ready) await lookAtDay();
  onNewDay(async (day) => {
    await store.load().catch(() => {});
    if (store.ready) lookAtDay(day);
  });
}

/** storage of the SDK, which also takes the module's data as it is: storage.set('copy', data.books). */
export const storage = { ...appStorage, set: (key, value, options) => appStorage.set(key, bare(value), options) };
