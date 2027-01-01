// The server of a module that is tried without being installed (TryModule.jsx): made-up notes and what the module keeps, all in the memory of
// this page. Nothing of it gets to the app's server, or to the notes on this device.
import { freshNotes, madeUpServer } from '../../module-sdk/preview/made-up.js';
import { ApiError } from '../api';
import { t } from '../i18n';
import { madeUpNotes } from './madeUpNotes';

const ON_THE_WAY = 40; // ms, as if it came from somewhere
const SMALL = 480; // px, the longer side of a picture that the module adds: its address is all of it, and has to fit in what a module may keep

async function pictureAt(file) {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) throw new ApiError(t("Couldn't load this picture."), 415, { code: 'not_a_picture' });
  const { width, height } = picture;
  const scale = Math.min(1, SMALL / Math.max(width, height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) });
  canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return { id: crypto.randomUUID(), url: canvas.toDataURL('image/webp', 0.8), width, height, size: file.size, mime_type: file.type }; // (Safari makes it a PNG)
}

/**
 * Gives what ServerContext holds (src/modules/custom/server.js), and the made-up server itself as `notes`.
 *   consent(allow, what)         the person allowed something, or took it back
 *   openNote(id), navigate(path)   the module sends them there; id is null when there is no such note
 */
export function tryServer({ consent, openNote, navigate }) {
  const notes = madeUpServer({ notes: freshNotes(madeUpNotes()) });
  const answer = async (make) => {
    await new Promise((done) => setTimeout(done, ON_THE_WAY));
    return { result: await make() };
  };
  return {
    notes,
    call: (id, method, params) => answer(() => notes.answer(method, params)),
    upload: (id, file) => answer(() => pictureAt(file)),
    consent: async (id, allow, what) => consent(allow, what),
    watch: notes.watch,
    getNote: async (id) => notes.data.notes.find((n) => n.id === id),
    onNotesChanged: (fn) => notes.watch(() => fn()),
    scheduleSync: () => {},
    sync: async () => {},
    sendLive: async () => {},
    openNote: (id) => openNote(notes.data.notes.some((n) => n.id === id) ? id : null),
    navigate,
  };
}
