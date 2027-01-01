// The projects of this person, kept with the module's own storage (1 MB in all), so they are on all their devices. Each has a key of its own:
//   projects            { [key]: { name, names, summary, summaries, color, icon, version, places, at, size, packed } }   what the first page shows (names: language -> name)
//   p:<key>             a project, packed tightly: { z } (base64 of deflated JSON), or { json } where a browser can't pack
//   v:<key>:<version>   how it was when it was packed: the same, with { at, version }
// (Parts of one's own are in parts.js.)
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { storage } from 'notes-sdk';
import { kept, mergeFields } from 'notes-kit';
import { deflate } from '../../../zip.mjs';
import { tidy } from '../model/project.js';

const VERSIONS = 5; // how many are kept of a project that were packed
const OTHERS = 3; // and how many that were put aside
const MOST = 8 * 1024 * 1024; // letters that may come out of a packed one: nothing but spaces packs into a thousandth, and may come from anyone
export const PICTURES_MOST = 200 * 1024; // of a project, as they are kept

/** Two devices changed the first page: each card goes the way of whoever changed it, and of one that both changed each field. */
export function mergeCards(mine, theirs, before) {
  const all = mergeFields(mine, theirs, before);
  for (const key of Object.keys(all)) if (Object.hasOwn(mine, key) && Object.hasOwn(theirs, key)) all[key] = mergeFields(mine[key], theirs[key], before?.[key]);
  return all;
}
export const index = kept('projects', {}, { merge: mergeCards, store: storage });
/** The cards of such an index: { cards: [{ key, name, … }], loading, error, reload }, the one that was changed last first. again: read it again when it is there already. */
export function useCards(of, { again = true } = {}) {
  const { value, ready, error } = useSyncExternalStore(of.onChange, () => of.state);
  useEffect(() => void ((again || !of.ready) && of.load().catch(() => {})), [of, again]);
  const cards = useMemo(() => Object.entries(value).map(([key, card]) => ({ key, ...card })).sort((a, b) => b.at - a.at), [value]);
  return { cards, loading: !ready, error, reload: () => of.load().catch(() => {}) };
}
/** What the first page shows. */
export const useProjects = () => {
  const { cards: projects, ...rest } = useCards(index);
  return { projects, ...rest };
};
const text = new TextEncoder();
/** (In pieces: a long list of arguments is too much for some browsers.) */
function base64(bytes) {
  let all = '';
  for (let i = 0; i < bytes.length; i += 8192) all += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(all);
}
const bytesOf = (code) => Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
/** A project as it is kept: { z } or { json }. */
export async function shrink(project) {
  const json = JSON.stringify(project);
  const packed = await deflate(text.encode(json));
  return packed ? { z: base64(packed) } : { json };
}
/** What is in there, as it was put in: nothing is put right yet. Rejects when it is broken, or much too large. */
export async function unpack({ z, json }) {
  if (json) return JSON.parse(json);
  const reader = new Blob([bytesOf(z)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder();
  let all = '';
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    all += decoder.decode(part.value, { stream: true });
    if (all.length <= MOST) continue;
    reader.cancel().catch(() => {});
    throw Object.assign(new Error('This is too large'), { code: 'too_big' });
  }
  return JSON.parse(all + decoder.decode());
}
const grow = async (value) => tidy(await unpack(value));

const gone = new Set(); // (one that is still open on the page may want to save itself)
export const newKey = () => Math.random().toString(36).slice(2, 10);
/** A text of a project in its other languages: { ja: '…' }. */
const inOthers = (project, text) => Object.fromEntries(Object.entries(project.words).map(([l, all]) => [l, text && all[text]]).filter(([, own]) => own));
/** What the first page shows of a project. */
const cardOf = (project, size) => ({ name: project.name, names: inOthers(project, project.name), summary: project.summary, summaries: inOthers(project, project.summary), color: project.color, icon: project.icon?.d || '', version: project.version, places: Object.keys(project.places), at: Date.now(), size });
function note(key, card) {
  if (!index.ready) index.load().catch(() => {}); // (the first page wasn't there yet: it is kept only once it was read)
  index.set((all) => ({ ...all, [key]: { ...all[key], ...card } }));
}

/** A new one is kept: gives its key. packed: the version it was packed in before, when it comes from there. */
export async function addProject(project, { packed } = {}) {
  const key = newKey();
  const value = await shrink(project);
  await storage.set(`p:${key}`, value);
  note(key, { ...cardOf(project, JSON.stringify(value).length), ...(packed && { packed }) });
  return key;
}
/** A project that is here was packed in this version, though not here. */
export const wasPacked = (key, packed) => note(key, { packed });
/** { project, stamp }: stamp says which one this is, for saving over it. Rejects with code 'gone' when it isn't there. */
export async function readProject(key) {
  const { value, updated_at: stamp } = await storage.entry(`p:${key}`);
  if (!value) throw Object.assign(new Error('This module is gone'), { code: 'gone' });
  return { project: await grow(value), stamp };
}
/** Write it over the one with this stamp; gives the new stamp. Rejects with code 'conflict' and { project, stamp } of the other when another device wrote meanwhile; without a project when
 *  it was deleted there. */
export async function writeProject(key, project, stamp) {
  if (gone.has(key)) return stamp;
  const value = await shrink(project);
  try {
    const { updated_at } = await storage.set(`p:${key}`, value, stamp === undefined ? {} : { updatedAt: stamp });
    note(key, cardOf(project, JSON.stringify(value).length));
    return updated_at;
  } catch (e) {
    if (e.code !== 'conflict') throw e;
    throw Object.assign(new Error('Changed on another device'), { code: 'conflict', project: e.data.value && (await grow(e.data.value)), stamp: e.data.updated_at });
  }
}
/** The last words of a page that goes: at once, so it isn't packed. Gives the new stamp, if anyone is left to hear it. */
export async function writeLast(key, project, stamp) {
  if (gone.has(key)) return stamp;
  const json = JSON.stringify(project);
  const sent = storage.set(`p:${key}`, { json }, stamp === undefined ? {} : { updatedAt: stamp });
  note(key, cardOf(project, json.length));
  index.flush().catch(() => {});
  return (await sent).updated_at;
}
/** Take a project away. Gives a function that brings it back. */
export async function removeProject(key) {
  const card = index.value[key];
  gone.add(key);
  let value;
  let old;
  try {
    ({ value } = await storage.entry(`p:${key}`));
    const { items } = await storage.list(`v:${key}:`);
    old = await Promise.all(items.map(async (i) => [i.key, await storage.get(i.key)]));
    await storage.delete(`p:${key}`);
  } catch (e) {
    gone.delete(key); // (it is still there, and can be worked on)
    throw e;
  }
  index.set((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)));
  // (Its versions only take room from here on.)
  await Promise.all(old.map(([k]) => storage.delete(k).catch(() => {})));
  return async () => {
    gone.delete(key);
    if (value) await storage.set(`p:${key}`, value);
    await Promise.all(old.map(([k, v]) => storage.set(k, v)));
    index.set((all) => ({ ...all, [key]: card }));
  };
}

/** Keep how it is now under its version: when it was packed, or before something else takes its place. */
export async function keepVersion(key, project, { packed = true, name = project.version } = {}) {
  const at = Date.now();
  await storage.set(`v:${key}:${name}`, { ...(await shrink(project)), at, version: project.version, packed });
  if (packed) note(key, { packed: project.version });
  const { items } = await storage.list(`v:${key}:`);
  // (Each for itself: what is put aside time and again, as with two open tabs, doesn't push out the packed ones.)
  const isAside = (i) => /^(?:other|before) /.test(i.key.slice(`v:${key}:`.length));
  const newest = items.sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
  const old = [...newest.filter((i) => !isAside(i)).slice(VERSIONS), ...newest.filter(isAside).slice(OTHERS)];
  await Promise.all(old.map((i) => storage.delete(i.key)));
}
/**
 * It goes out as this version, and all about that is kept at once and not when the app says how it went: who installs it may go on to the new module right from the
 * app's window, and then this page is gone.
 * { done: rejects when it can't be put under the earlier versions, takeBack(): for when they only looked }
 */
export function packAs(key, project) {
  const name = `v:${key}:${project.version}`;
  const before = index.value[key]?.packed;
  note(key, { packed: project.version });
  index.flush().catch(() => {});
  const keeping = storage.get(name).catch(() => null).then((old) => keepVersion(key, project).then(() => old));
  const takeBack = async () => {
    note(key, { packed: before });
    const old = await keeping.catch(() => null);
    note(key, { packed: before });
    await (old ? storage.set(name, old) : storage.delete(name)).catch(() => {});
  };
  return { done: keeping, takeBack };
}
/** [{ key, version, at, packed }], the newest first. */
export async function versionsOf(key) {
  const { items } = await storage.list(`v:${key}:`);
  const all = await Promise.all(items.map(async (i) => ({ key: i.key, ...(await storage.get(i.key)) })));
  return all.map(({ key: id, version, at, packed }) => ({ key: id, version, at, packed })).sort((a, b) => b.at - a.at);
}
export const openVersion = async (key) => grow(await storage.get(key));
const JUST_NOW = 60_000;
/** { used, limit } in bytes. A project that has no card, as its page went away too early, gets one: nobody could open or delete it otherwise. */
export async function room() {
  const { items, used, limit } = await storage.list('p:');
  const lost = index.ready ? items.filter((i) => Date.now() - Date.parse(i.updated_at) > JUST_NOW).map((i) => [i.key.slice(2), i.size]).filter(([key]) => !index.value[key] && !gone.has(key)) : [];
  for (const [key, size] of lost) await readProject(key).then(({ project }) => note(key, cardOf(project, size)), () => {});
  return { used, limit };
}
