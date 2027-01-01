// Dates in words. A day is written "2026-12-30", as in notes (note.due, 📅 in checklists), and is the same day in every time zone.
import { intl, t } from './texts.js';

const two = (n) => String(n).padStart(2, '0');
/** The day a moment is on here: dayOf(new Date()) is today. */
export const dayOf = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
/** A day as a Date, at noon: whatever the clocks do, adding days to it stays right. Null when there is no such day. */
export function dateOf(day) {
  const [, y, m, d] = (/^(\d{4})-(\d\d)-(\d\d)$/.exec(day) || []).map(Number);
  const date = new Date(y, m - 1, d, 12);
  return y && dayOf(date) === day ? date : null;
}
/** The day so many days after this one, or before it: addDays('2026-12-30', 2) is '2027-01-01'. */
export function addDays(day, n) {
  const date = dateOf(day);
  date.setDate(date.getDate() + n);
  return dayOf(date);
}
/** How many days from one day to another: 1 from today to tomorrow. */
export const daysBetween = (from, to) => Math.round((dateOf(to) - dateOf(from)) / 86_400_000);

/** The day it is. endsAt: the hour at which it ends, for who is up late: with 4, three in the morning is still the day before. */
export function today({ endsAt = 0, now = new Date() } = {}) {
  const day = dayOf(now);
  return now.getHours() < endsAt ? addDays(day, -1) : day;
}
/**
 * Run fn(day, before) when it has become another day, also while the page was away. endsAt: as in today(); busy(): whether it has to wait, because
 * someone is writing say. Gives a function that stops it.
 */
export function onNewDay(fn, { endsAt = 0, busy = () => false } = {}) {
  let day = today({ endsAt });
  const look = () => {
    const now = today({ endsAt });
    if (now === day || document.visibilityState !== 'visible' || busy()) return;
    const before = day;
    day = now;
    fn(now, before);
  };
  const timer = setInterval(look, 30_000);
  document.addEventListener('visibilitychange', look);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', look);
  };
}

const moment = (at) => (at instanceof Date ? at : typeof at === 'string' && dateOf(at)) || new Date(at);
/** A day or a moment as Intl writes it: dateText(day, { month: 'long', year: 'numeric' }). */
export const dateText = (at, options = { day: 'numeric', month: 'short', year: 'numeric' }) => intl('DateTimeFormat', options).format(moment(at));
/** "14:30" */
export const timeText = (at) => dateText(at, { hour: 'numeric', minute: '2-digit' });

/** A day in few words: Today, Tomorrow, Wed, 30 Dec. What isn't a day (a slip of the pen) stays as it is. */
export function dayText(day, now = new Date()) {
  const date = dateOf(day);
  if (!date) return day;
  const days = daysBetween(dayOf(now), day);
  if (days === 0) return t('Today');
  if (days === 1) return t('Tomorrow');
  if (days === -1) return t('Yesterday');
  if (days > 1 && days < 7) return dateText(date, { weekday: 'short' });
  return dateText(date, { day: 'numeric', month: 'short', ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
}
/** A moment in few words: the time when it is today ("Today 14:30"), else the day. */
export function momentText(at, now = new Date()) {
  const day = dayOf(moment(at));
  return day === dayOf(now) ? `${t('Today')} ${timeText(at)}` : dayText(day, now);
}
/** When a moment is, seen from now: "in 10 minutes", "tomorrow", "3 days ago". */
export function relativeText(at, now = new Date()) {
  const word = intl('RelativeTimeFormat', { numeric: 'auto' });
  const date = moment(at);
  const days = daysBetween(dayOf(now), dayOf(date));
  // (Not for one year: that is written as "next year", which 13 months from December isn't.)
  if (Math.abs(days) >= 548) return word.format(Math.round(days / 365.25), 'year');
  if (Math.abs(days) >= 60) return word.format(Math.round(days / 30.4), 'month');
  if (days) return word.format(days, 'day');
  const minutes = Math.round((date - now) / 60_000);
  return Math.abs(minutes) < 60 ? word.format(minutes, 'minute') : word.format(Math.round(minutes / 60), 'hour');
}
