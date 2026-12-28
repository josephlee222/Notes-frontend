import { language, locale, num, t } from './i18n';

export function formatBytes(n) {
  if (n == null) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${num(v < 10 && i > 0 ? Number(v.toFixed(1)) : Math.round(v))} ${units[i]}`;
}

/** How much of their storage a person uses, in words. */
export function storageText({ storage_used: used, storage_quota: quota }) {
  if (quota == null) return t('{used} used · No limit', { used: formatBytes(used || 0) });
  return t('{used} of {quota} used', { used: formatBytes(used || 0), quota: formatBytes(quota) });
}

/** At most max letters of a text, with "…" where something was left out. */
export function shorten(text, max) {
  const letters = [...text];
  return letters.length > max ? `${letters.slice(0, max).join('').trimEnd()}…` : text;
}

// toLocaleDateString and friends build a new formatter on every call, which adds up in lists (a few
// hundred task rows or calendar entries cost tens of ms on a phone). One formatter per set of options.
const formatters = new Map();
/** Same as date.toLocaleString(), in the app's language and with the formatter kept for next time. '' for a date that isn't one. */
export function formatDate(date, opts) {
  if (isNaN(date)) return ''; // format() would throw, and take the page with it
  const key = language() + JSON.stringify(opts);
  let f = formatters.get(key);
  if (!f) formatters.set(key, (f = new Intl.DateTimeFormat(locale(), opts)));
  return f.format(date);
}
const TIME = { hour: 'numeric', minute: '2-digit' };
/** "6:34 AM" in the user's locale. */
export const timeOf = (date) => formatDate(date, TIME);

// Dates that read the same in every locale: never all-numeric, so 12/8 can't be taken for 8 December
// in one place and 12 August in another. Today shows the time, then "Yesterday", then "8 Dec",
// and the year only when it isn't this year.
const sameDay = (a, b) => a.toDateString() === b.toDateString();
export function friendlyDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const now = new Date();
  if (sameDay(d, now)) return timeOf(d);
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (sameDay(d, y)) return t('Yesterday');
  return formatDate(d, d.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

/** When a reminder is, in short: "Tomorrow, 9:00", "28 Dec, 9:00", and only the date in another year. */
const DAY_TIME = { day: 'numeric', month: 'short', ...TIME };
const DAY_YEAR = { day: 'numeric', month: 'short', year: 'numeric' };
export function reminderTime(at, now = new Date()) {
  if (isNaN(at)) return '';
  const day = [[-1, t('Yesterday')], [0, t('Today')], [1, t('Tomorrow')]].find(([days]) => sameDay(at, new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)));
  if (day) return t('{day}, {time}', { day: day[1], time: timeOf(at) });
  return formatDate(at, at.getFullYear() === now.getFullYear() ? DAY_TIME : DAY_YEAR);
}

/** A day to come with its weekday, "Mon 4 Jan, 9:00", and with the year when it is far off. */
export const dayTime = (at, now = Date.now()) => formatDate(new Date(at), { weekday: 'short', ...DAY_TIME, ...(at - now > 300 * 864e5 && { year: 'numeric' }) });

// A full date and time with the month in words, such as "9 Dec 2026, 6:34 AM".
export const dateTime = (iso) => (iso ? formatDate(new Date(iso), { dateStyle: 'medium', timeStyle: 'short' }) : '');
export const dateOnly = (iso) => (iso ? formatDate(new Date(iso), { dateStyle: 'medium' }) : '');

/** A date for a narrow place, cut where it may go on to a second line: at spaces (but not in "9:00 AM"), and in Japanese
 *  and Chinese after the year and before the weekday. Every other part of the answer is the (maybe invisible) space between
 *  two. See DateText. */
export const dateParts = (date) => date.replace(/年(?=\d)|日(?=[(（週周])/g, '$&\u200b').split(/(\s(?![ap]\.?m)|\u200b)/i);
