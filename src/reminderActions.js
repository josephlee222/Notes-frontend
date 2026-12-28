// What is done about a reminder that rang, on this device: from the bar in its note, and from its notification when the
// service worker has no connection (public/push-sw.js). All of it works offline and goes up with the next sync.
//
// Which ring it is about is told by its time in milliseconds: the ?rang= in the address of a note that a notification
// opened, and `at` in the notification's data.
import { getNote } from './db';
import { updateNotes } from './notes';
import { dealtWith } from './push';

const HOUR = 3600e3;
const timeOf = (n) => Date.parse(n?.reminder_at) || 0;
const repeatOf = (n) => (n?.reminder_repeat ? import('./repeat') : null); // (only a note that repeats needs it)

// Whether the note's reminder is the one that rang at `at`, or repeats and only went on to its next time since. (A device
// that was off for days hasn't gone on yet: then it is the time that is behind.)
function still(n, at, repeat) {
  const next = timeOf(n);
  if (!next || n.deleted) return false;
  if (next === at) return true;
  const rule = n.reminder_repeat ? repeat?.parseRule(n.reminder_repeat) : null;
  return !!rule && (next > at ? repeat.ringsAt(rule, next) : at <= Date.now() && repeat.ringsAt(rule, at));
}

/** Whether there is still something to snooze or finish about a note's reminder that rang at `at` (milliseconds). Not when
 *  it was moved, snoozed or removed since, here or on another device. */
export const isOccurrence = async (note, at) => still(note, at, await repeatOf(note));

// Changes the reminder unless it became another one since `note` was read, and takes its notification away.
async function settle(note, fields, at) {
  const repeat = await repeatOf(note);
  if (at <= Date.now()) await dealtWith(note.id, at);
  const done = await updateNotes([note.id], (n) => (still(n, timeOf(note), repeat) ? fields : null));
  closeReminder(note.id);
  return done;
}

/** Rings again at `until` (a Date or milliseconds); one that repeats then goes on by its rule. at: when it rang, for one that
 *  has gone on since. Resolves to { count, undo } like updateNotes: count is 0 when the reminder was changed elsewhere in the
 *  meantime. */
export const snoozeReminder = (note, until, at = timeOf(note)) => settle(note, { reminder_at: new Date(until).toISOString(), reminder_sent: false }, at);

/** Done with it: a reminder that doesn't repeat goes. One that does has its next time already, or gets it now when nobody
 *  has rung for it yet; there is nothing to take back then, and count is 0. */
export async function finishReminder(note, at = timeOf(note)) {
  if (!note.reminder_repeat) return settle(note, { reminder_at: null }, at);
  const now = Date.now();
  const { nextTime, parseRule } = await repeatOf(note);
  const rule = timeOf(note) <= now ? parseRule(note.reminder_repeat) : null;
  if (rule) await settle(note, { reminder_at: new Date(nextTime(rule, now)).toISOString(), reminder_sent: false }, at);
  else {
    if (at <= now) await dealtWith(note.id, at);
    closeReminder(note.id);
  }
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

const finished = new Set();
/** fn(note id, at) runs when Done was pressed on the notification of a reminder that repeats: that changes nothing in the
 *  note, but the bar in it is done with. Returns a stop function. */
export function onFinished(fn) {
  finished.add(fn);
  return () => finished.delete(fn);
}

/** A button on a notification, handed over by the service worker: { note: its id, at, action, by }. Resolves to whether that
 *  was done here. by: until when it waits for the answer. A window that was asleep may hear of it much later, when the
 *  person has pressed again, or the next one rang. */
export async function pressed({ note: id, at, action, by }) {
  if (Date.now() > by) return false;
  const note = await getNote(id);
  if (!(await isOccurrence(note, at))) return false;
  if (action === 'snooze') return (await snoozeReminder(note, Date.now() + HOUR, at)).count > 0;
  if (note.reminder_repeat) finished.forEach((fn) => fn(id, at));
  else await finishReminder(note);
  return true;
}
