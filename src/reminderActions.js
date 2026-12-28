// What is done about a reminder that rang, on this device: from the bar in its note, and from its notification when the
// service worker has no connection (public/push-sw.js). All of it works offline and goes up with the next sync.
//
// Which ring it is about is told by its time in milliseconds: the ?rang= in the address of a note that a notification
// opened, and `at` in the notification's data.
import { getNote } from './db';
import { updateNotes } from './notes';

const HOUR = 3600e3;
const timeOf = (n) => Date.parse(n?.reminder_at) || 0;
const repeatOf = (n) => (n?.reminder_repeat ? import('./repeat') : null); // (only a note that repeats needs it)

// Whether the note's reminder is the one that rang at `at`, or repeats and only went on to its next time since.
function still(n, at, repeat) {
  const next = timeOf(n);
  if (!next || n.deleted) return false;
  if (next === at) return true;
  const rule = next > at && n.reminder_repeat ? repeat?.parseRule(n.reminder_repeat) : null;
  return !!rule && repeat.ringsAt(rule, next);
}

/** Whether there is still something to snooze or finish about a note's reminder that rang at `at` (milliseconds). Not when
 *  it was moved, snoozed or removed since, here or on another device. */
export const isOccurrence = async (note, at) => still(note, at, await repeatOf(note));

// Changes the reminder unless it became another one since `note` was read, and takes its notification away.
async function settle(note, fields) {
  const repeat = await repeatOf(note);
  const done = await updateNotes([note.id], (n) => (still(n, timeOf(note), repeat) ? fields : null));
  closeReminder(note.id);
  return done;
}

/** Rings again at `until` (a Date or milliseconds); one that repeats then goes on by its rule. Resolves to { count, undo }
 *  like updateNotes: count is 0 when the reminder was changed elsewhere in the meantime. */
export const snoozeReminder = (note, until) => settle(note, { reminder_at: new Date(until).toISOString(), reminder_sent: false });

/** Done with it: a reminder that doesn't repeat goes, one that does has its next time already (count is 0 then). */
export async function finishReminder(note) {
  if (!note.reminder_repeat) return settle(note, { reminder_at: null });
  closeReminder(note.id);
  return { count: 0, undo: async () => {} };
}

/** Takes a note's reminder off this device's screen. For whatever else deals with it in the app: removed, or moved. */
export async function closeReminder(noteId) {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    (await reg.getNotifications({ tag: `reminder-${noteId}` })).forEach((n) => n.close());
  } catch {
    /* a browser without notifications, or no service worker yet */
  }
}

/** A button on a notification, handed over by the service worker: { note: its id, at, action }. Resolves to whether that
 *  was done here. */
export async function pressed({ note: id, at, action }) {
  const note = await getNote(id);
  if (!(await isOccurrence(note, at))) return false;
  if (action === 'done') return !!(await finishReminder(note));
  return (await snoozeReminder(note, Date.now() + HOUR)).count > 0;
}
