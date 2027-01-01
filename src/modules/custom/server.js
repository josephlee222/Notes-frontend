// What answers a module's calls: the app's server, and the notes as they are on this device. Whatever shows a module that isn't
// installed gives its frames another one (src/trying/tryServer.js).
import { createContext } from 'react';
import { Api } from '../../api';
import { getNote } from '../../db';
import { sendLive } from '../../live';
import { watchNotes } from '../../noteEvents';
import { onNotesChanged, scheduleSync, sync } from '../../sync';

/**
 *   call(id, method, params), upload(id, file), consent(id, allow, what)   as in api.js
 *   watch(fn)   runs fn([{ id, type, updated_at }]) when notes change
 *   getNote, onNotesChanged, scheduleSync, sync, sendLive   as in db.js, sync.js and live.js
 * And where the module may send people, for one with notes that the app doesn't have: openNote(id), navigate(path).
 */
export const ServerContext = createContext({
  call: (...what) => Api.moduleCall(...what),
  upload: (...what) => Api.moduleUpload(...what),
  consent: (...what) => Api.moduleConsent(...what),
  watch: watchNotes,
  getNote,
  onNotesChanged,
  scheduleSync,
  sync,
  sendLive,
});
