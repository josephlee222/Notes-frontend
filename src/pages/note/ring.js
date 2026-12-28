// The bar about a reminder that rang (ReminderBar.jsx): which ring it is about, and what it says.
import { formatDate } from '../../format';
import { t } from '../../i18n';
import { lastTime, nextTime, parseRule } from '../../repeat';

// ---- Which ring ----

const MINUTE = 60e3;
const WEEK = 7 * 24 * 60 * MINUTE;
const timeIn = (note) => Date.parse(note.reminder_at) || null;

// When a reminder last rang whose time is over. A device that was off for days has an old time of one that repeats: that has
// rung since, by its rule (takeTurns in reminderTurns.js has it the same), or as the page heard.
function lastRing(note, now, heard = null) {
  const rule = parseRule(note.reminder_repeat);
  return rule ? Math.max(timeIn(note), lastTime(rule, now), heard) : timeIn(note);
}

/** The time of the ring that a note's bar would be about, or null: of a reminder that has passed, or else the one that the
 *  page heard of (rang, see useRang). opened: since when the page shows the note. Whoever archives a note after it rang has
 *  put the reminder away (inReminders in components/noteFilters.js): of that only a notification brings the bar. And of one
 *  that rang over a week ago: the chip and the Reminders view say enough by then. */
export function ringAt(note, rang, now, opened = 0) {
  const at = timeIn(note);
  const last = at && at <= now ? lastRing(note, now, rang.at) : rang.at;
  if (rang.at === last) return rang.done ? null : last;
  const away = note.archived && !note.reminder_repeat && last <= opened;
  return away || last < now - WEEK ? null : last;
}

/** When a note rang that is another one now because its reminder repeats and went on, or null. The server does that, whose
 *  clock may be a little ahead. */
export function wentOnFrom(was, note, now) {
  const at = timeIn(was);
  return was.reminder_repeat && was.reminder_repeat === note.reminder_repeat && at < timeIn(note) && at < now + 2 * MINUTE ? lastRing(was, now) : null;
}

// ---- What it says ----

const HALF_YEAR = 180;
const midnight = (at) => new Date(at).setHours(0, 0, 0, 0);
/** How many days a time is after today, by the calendar. */
const daysTo = (at, now) => Math.round((midnight(at) - midnight(now)) / 864e5);

/** "09:00", as the note's chip has it. */
export const clock = (at) => formatDate(new Date(at), { timeStyle: 'short' });
/** "Thu 31 Dec, 09:00", with the year when that is far off. */
function dayAndTime(at, now) {
  const year = Math.abs(daysTo(at, now)) > HALF_YEAR ? 'numeric' : undefined;
  return t('{day}, {time}', { day: formatDate(new Date(at), { weekday: 'short', day: 'numeric', month: 'short', year }), time: clock(at) });
}

export function rangText(at, now) {
  const days = Math.min(daysTo(at, now), 0); // (at midnight `now` may still be the day before)
  if (days === 0) return t('Reminder from today, {time}', { time: clock(at) });
  if (days === -1) return t('Reminder from yesterday, {time}', { time: clock(at) });
  return t('Reminder from {date}', { date: dayAndTime(at, now) });
}

/** When a reminder that rang at `at` rings next, '' when it doesn't repeat. */
export function nextText(note, at, now = Date.now()) {
  const rule = parseRule(note.reminder_repeat);
  if (!rule) return '';
  const next = Date.parse(note.reminder_at);
  return t('Next: {date}', { date: dayAndTime(next > now ? next : nextTime(rule, Math.max(at, now)), now) }); // (it may not have gone on yet)
}

export function snoozedText(until, now = Date.now()) {
  const days = daysTo(until, now);
  if (days === 0) return t('Snoozed until {time}', { time: clock(until) });
  if (days === 1) return t('Snoozed until tomorrow, {time}', { time: clock(until) });
  return t('Snoozed until {time}', { time: dayAndTime(until, now) });
}
