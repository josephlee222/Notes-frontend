// Repeating reminders while the app is open: each rings when its time comes and goes on to its next one, as the server does
// by itself (send_due_reminders in the API's app/push.py). So it isn't a change of the person's: nothing is sent, and what
// the server says later counts. Loaded when such a reminder is due (checkLocalReminders in push.js).
import { changeNotes } from './db';
import { lastTime, nextTime, parseRule, ringsAt } from './repeat';
import { emitNotesChanged, getSyncState } from './sync';

const timeOf = (n) => Date.parse(n?.reminder_at) || 0;

/**
 * turns: [note, was] of each that is due, `was` being the note itself. Or, when the server went on first and this device heard
 * of it before it looked, the note as it was the last time, whose time has just passed.
 * ring(note, at) shows it, unless this device did before; it resolves to false when it is too late, and is null on a device
 * that can't.
 */
export async function takeTurns(turns, now, ring) {
  const due = new Map(); // note id -> whether it has rung here
  for (const [n, was] of turns) {
    const rule = parseRule(n.reminder_repeat);
    if (!rule) continue; // (this browser doesn't know its time zone, say: then the server goes on)
    if (was !== n) {
      if (ringsAt(rule, timeOf(n))) await ring?.(n, timeOf(was));
      continue;
    }
    // After days without the app, the time it had is an old one: it rings for the last there was, as a push would. (Not one
    // out of a backup, which says that it had its turn.)
    due.set(n.id, !n.reminder_sent && (await ring?.(n, Math.max(timeOf(n), lastTime(rule, now) ?? 0))));
  }
  if (!due.size) return;
  await changeNotes([...due.keys()], (n) => goOn(n, now, due.get(n?.id)));
  emitNotesChanged();
}

// The note with the next time of its reminder, or undefined when it stays as it is.
function goOn(n, now, rang) {
  const rule = parseRule(n?.reminder_repeat);
  const at = timeOf(n);
  if (!rule || !at || at > now) return undefined;
  const base = n.base_settings;
  const known = !n.dirty || (!!base && base.reminder_repeat === n.reminder_repeat && timeOf(base) === at); // to the server
  // Set here and not sent yet, and it didn't ring (this device can't, or the app was closed): the server still can when it
  // gets there.
  if (!known && !rang) return undefined;
  // On its way to the server right now: with the answer the next time would look like a change made since. Next look.
  if (n.dirty && getSyncState().status === 'syncing') return undefined;
  const reminder_at = new Date(nextTime(rule, now)).toISOString();
  return { ...n, reminder_at, reminder_sent: false, ...(base && known && { base_settings: { ...base, reminder_at } }) };
}
