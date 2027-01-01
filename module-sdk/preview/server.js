// The made-up server of the preview (made-up.js), kept in this browser's localStorage. It also stands in for the parts of the app that know its own notes (see preview.mjs).
import { galleryItems } from './gallery.js';
import { freshNotes, madeUpServer, RefusedError } from './made-up.js';

const KEY = 'module-preview';
let had = null;
try {
  had = JSON.parse(localStorage.getItem(KEY));
} catch {
  // (Nothing that could be read: it starts afresh.)
}
// (What is in the gallery from the start comes anew each time, as it is in its file by then.)
const isNew = ({ id }) => id.startsWith('mine-');
export const server = madeUpServer({ notes: had?.notes || freshNotes(), storage: had?.storage || {}, gallery: had?.gallery || [], keep: (data) => localStorage.setItem(KEY, JSON.stringify({ ...data, gallery: data.gallery.filter(isNew) })) });
let samples = [];
/** What is shared in the module from the start: gallery.samples.js in its folder. */
export function fillGallery(all) {
  samples = all;
  server.data.gallery.push(...galleryItems(all));
}
/** Everything as it was at first. */
export function startAfresh() {
  server.startAfresh();
  fillGallery(samples);
}

/** A moment passes, as on the way to a server. `preview.fail` in the console ('rate_limited', say) makes the next calls fail. */
async function onTheWay() {
  await new Promise((done) => setTimeout(done, window.preview?.slow ?? 40));
  const { fail } = window.preview || {};
  if (fail) throw new RefusedError(`The preview was told to fail: ${fail}`, fail);
}
/** What `answer` gives, as if it came from the server. */
export async function reply(answer) {
  await onTheWay();
  return { result: answer() };
}
/** One call of the module's. (Each keeps its own.) */
export const call = (id, method, params) => reply(() => server.answer(method, params, (server.data.storage[id] ||= {})));
/** A picture of the module's, kept by preview.mjs as long as that runs. */
export async function upload(id, file) {
  await onTheWay();
  const { url } = await (await fetch('/uploads/', { method: 'POST', body: file, headers: { 'Content-Type': file.type } })).json();
  const picture = await createImageBitmap(file).catch(() => null);
  return { result: { id: url.split('/').pop(), url, width: picture?.width, height: picture?.height, size: file.size, mime_type: file.type } };
}
export const allNotes = () => server.data.notes;
/** Change a note as if it happened on another device. */
export const changeNote = server.change;
/** What this module keeps, { key: value }; and keep something as if it happened on another device (undefined takes it away). */
export const keptBy = (id) => Object.fromEntries(Object.entries(server.data.storage[id] || {}).map(([key, { value }]) => [key, value]));
export const keepFor = (id, key, value) => server.answer(value === undefined ? 'storage.delete' : 'storage.set', { key, value }, (server.data.storage[id] ||= {}));

// src/noteEvents.js
export const watchNotes = server.watch;
// src/db.js
export const getNote = async (id) => structuredClone(server.data.notes.find((n) => n.id === id));
export const getMeta = async () => null;
export const setMeta = getMeta;
// src/sync.js
export const onNotesChanged = (fn) => server.watch(() => fn());
export const onServerChanges = onNotesChanged;
export const scheduleSync = () => {};
export const sync = async () => {};
export const keepCopy = getMeta;
export const subscribeSync = () => () => {};
// src/notes.js
export const listNotes = async () => [];
export const listNow = async () => [];
export const listTemplates = listNotes;
export const listTrash = listNotes;
export const updateNote = getMeta;
export const writable = () => false;
// src/live.js
export const sendLive = async () => {};
