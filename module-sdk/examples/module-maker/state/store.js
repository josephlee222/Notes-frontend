// The projects of this person, kept with the module's own storage (1 MB in all), so they are on all their devices. Each has a key of its own:
//   projects            { [key]: { name, summary, color, icon, version, places, at, size, packed } }   what the first page shows
//   p:<key>             a project, packed tightly: { z } (base64 of deflated JSON), or { json } where a browser can't pack
//   v:<key>:<version>   how it was when it was packed: the same, with { at, version }
import { useEffect, useSyncExternalStore } from 'react';
import { storage } from 'notes-sdk';
import { kept } from 'notes-kit/react';
import { deflate } from '../../../zip.mjs';
import { tidy } from '../model/project.js';

const VERSIONS = 5; // how many are kept of a project
export const PICTURES_MOST = 200 * 1024; // of a project, as they are kept

export const index = kept('projects', {});
/** What the first page shows: { projects: [{ key, name, … }], loading, error, reload }, the one that was changed last first. */
export function useProjects() {
  const { value, ready, error } = useSyncExternalStore(index.onChange, () => index.state);
  useEffect(() => void index.load().catch(() => {}), []);
  const projects = Object.entries(value).map(([key, card]) => ({ key, ...card })).sort((a, b) => b.at - a.at);
  return { projects, loading: !ready, error, reload: () => index.load().catch(() => {}) };
}
const text = new TextEncoder();
/** (In pieces: a long list of arguments is too much for some browsers.) */
function base64(bytes) {
  let all = '';
  for (let i = 0; i < bytes.length; i += 8192) all += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(all);
}
const bytesOf = (code) => Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
async function shrink(project) {
  const json = JSON.stringify(project);
  const packed = await deflate(text.encode(json));
  return packed ? { z: base64(packed) } : { json };
}
async function grow({ z, json }) {
  if (json) return tidy(JSON.parse(json));
  const stream = new Blob([bytesOf(z)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return tidy(JSON.parse(await new Response(stream).text()));
}

const gone = new Set(); // (one that is still open on the page may want to save itself)
const newKey = () => Math.random().toString(36).slice(2, 10);
/** What the first page shows of a project. */
const cardOf = (project, size) => ({ name: project.name, names: Object.fromEntries(Object.entries(project.words).map(([l, all]) => [l, all[project.name]]).filter(([, name]) => name)), summary: project.summary, color: project.color, icon: project.icon?.d || '', version: project.version, places: Object.keys(project.places), at: Date.now(), size });
const note = (key, card) => index.set((all) => ({ ...all, [key]: { ...all[key], ...card } }));

/** A new one is kept: gives its key. */
export async function addProject(project) {
  const key = newKey();
  const value = await shrink(project);
  await storage.set(`p:${key}`, value);
  note(key, cardOf(project, JSON.stringify(value).length));
  return key;
}
/** { project, stamp }: stamp says which one this is, for saving over it. Rejects with code 'gone' when it isn't there. */
export async function readProject(key) {
  const { value, updated_at: stamp } = await storage.entry(`p:${key}`);
  if (!value) throw Object.assign(new Error('This module is gone'), { code: 'gone' });
  return { project: await grow(value), stamp };
}
/** Write it over the one with this stamp; gives the new stamp. Rejects with code 'conflict' and { project, stamp } of the other when another device wrote meanwhile. */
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
/** Take a project away. Gives a function that brings it back. */
export async function removeProject(key) {
  const card = index.value[key];
  gone.add(key);
  const { value } = await storage.entry(`p:${key}`);
  const { items } = await storage.list(`v:${key}:`);
  const old = await Promise.all(items.map(async (i) => [i.key, await storage.get(i.key)]));
  index.set((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)));
  await Promise.all([`p:${key}`, ...items.map((i) => i.key)].map((k) => storage.delete(k)));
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
  const old = items.sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1)).slice(VERSIONS);
  await Promise.all(old.map((i) => storage.delete(i.key)));
}
/** [{ key, version, at, packed }], the newest first. */
export async function versionsOf(key) {
  const { items } = await storage.list(`v:${key}:`);
  const all = await Promise.all(items.map(async (i) => ({ key: i.key, ...(await storage.get(i.key)) })));
  return all.map(({ key: id, version, at, packed }) => ({ key: id, version, at, packed })).sort((a, b) => b.at - a.at);
}
export const openVersion = async (key) => grow(await storage.get(key));
/** { used, limit } in bytes. */
export const room = () => storage.list('p:').then(({ used, limit }) => ({ used, limit }));
