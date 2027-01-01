// The parts of one's own (see model/own.js), kept as the projects are: those of a person are there in all their modules, on all their devices.
//   parts     { [key]: { name, icon: 'M…' (an outline) or '', type, about, data: [names], at, size, from: the key of the project it is from, part: its name there, shared: see noteShared() in store.js } }   the list of parts shows these
//   o:<key>   the small project, packed like p:<key>
// What a card says counts: another name or icon is only changed there.
import { storage } from 'notes-sdk';
import { kept } from 'notes-kit';
import { shrink, unpack } from './packed.js';
import { mergeCards, newKey, useCards } from './store.js';

export const parts = kept('parts', {}, { merge: mergeCards, store: storage });
/** They are read along with the project, so that the list of parts has them as it shows. */
export const readParts = () => parts.load().catch(() => {});
/** { cards: [{ key, name, … }], loading, error, reload }, the one that was saved last first. */
export const useParts = () => useCards(parts, { again: false });

const bodies = new Map(); // key -> { at, body }: each is only fetched once, for as long as it is the same
/** The small project as it was put in there (model/tidy.js puts it right). Rejects with code 'gone' when it isn't there. */
export function partBody(key) {
  const at = parts.value[key]?.at;
  const last = bodies.get(key);
  if (last && last.at === at) return last.body;
  const body = storage.get(`o:${key}`).then((value) => {
    if (!value) throw Object.assign(new Error('This part is gone'), { code: 'gone' });
    return unpack(value);
  });
  bodies.set(key, { at, body });
  body.catch(() => bodies.get(key)?.body === body && bodies.delete(key)); // (the next time may be better)
  return body;
}

/** Once the list is kept as it is now. Rejects when that fails. */
async function listKept() {
  do await parts.flush();
  while (parts.saving && !parts.error); // (another device wrote meanwhile)
  if (parts.error) throw parts.error;
}
const setCard = (key, card) => parts.set((all) => (card ? { ...all, [key]: card } : Object.fromEntries(Object.entries(all).filter(([one]) => one !== key))));
/** card: what of it isn't known by the part itself (name, icon, from, part). over: the key of one whose place it takes. Gives a function that makes that undone. */
export async function savePart(own, card, over) {
  if (!parts.ready) await parts.load(); // (what it is put beside)
  const key = over || newKey();
  const before = parts.value[key];
  const was = before && (await storage.get(`o:${key}`));
  const value = await shrink(own);
  // (First what it is, then that it is there.)
  await storage.set(`o:${key}`, value);
  const at = Date.now();
  bodies.set(key, { at, body: Promise.resolve(own) });
  setCard(key, { about: '', ...before, ...card, type: own.screens.main.parts[0].type, data: Object.keys(own.data), at, size: JSON.stringify(value).length });
  const back = async () => {
    if (!was) return void (await removePart(key));
    await storage.set(`o:${key}`, was);
    setCard(key, before);
  };
  try {
    await listKept();
  } catch (e) {
    if (e.code !== 'storage_full') return back; // (it is tried again by itself)
    await back().catch(() => {}); // (nobody would find it without its card)
    throw e;
  }
  return back;
}
/** fields: name, icon or shared. */
export const changePart = (key, fields) => parts.value[key] && setCard(key, { ...parts.value[key], ...fields });
/** Take one away. Gives a function that brings it back. */
export async function removePart(key) {
  const card = parts.value[key];
  const value = await storage.get(`o:${key}`);
  setCard(key, null);
  // (A card without what it stands for would be worse than the other way round.)
  await listKept().then(() => storage.delete(`o:${key}`)).catch((e) => {
    setCard(key, card);
    throw e;
  });
  return async () => {
    if (value) await storage.set(`o:${key}`, value);
    setCard(key, card);
  };
}
