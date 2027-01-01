// Days as texts like "2026-12-27" and months as "2026-12", the same everywhere whatever the time zone, and how they are written.
import { dateOf, dateText, dayOf, language } from 'notes-kit';

// Someone who is still up at two is telling of the day before. As in Flashcards, a day ends at four in the morning.
export const DAY_ENDS = 4;

const two = (n) => String(n).padStart(2, '0');

/** Whether the day it is is no longer the one in the calendar: it is past midnight, and before four. */
export const isLate = (now = new Date()) => now.getHours() < DAY_ENDS;
export const monthOf = (day) => day.slice(0, 7);
export const yearOf = (day) => day.slice(0, 4);
export const dayIn = (day) => Number(day.slice(8, 10));

/** `n` months later, or earlier. */
export function addMonths(month, n) {
  const date = dateOf(`${month}-01`);
  date.setMonth(date.getMonth() + n);
  return monthOf(dayOf(date));
}
/** The same day a month (12: a year) ago, or null when that month didn't have it. */
export function monthsBefore(day, n) {
  const other = `${addMonths(monthOf(day), -n)}-${day.slice(8, 10)}`;
  return dateOf(other) && other;
}
/** 0 for Monday to 6 for Sunday. */
export const weekdayOf = (day) => (dateOf(day).getDay() + 6) % 7;
/** The months of a year. */
export const monthsOf = (year) => Array.from({ length: 12 }, (_, i) => `${year}-${two(i + 1)}`);
/** All days of a month. */
export function daysOf(month) {
  const [y, m] = month.split('-').map(Number);
  return Array.from({ length: new Date(y, m, 0, 12).getDate() }, (_, i) => `${month}-${two(i + 1)}`);
}
/** A month as its weeks from Monday to Sunday, 4 to 6 of them, with null for days of other months. */
export function weeksOf(month) {
  const days = daysOf(month);
  const cells = [...Array(weekdayOf(days[0])).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

// ---- In words --------------------------------------------------------------------------------------------------------

/** "Sunday 27 December", with the year when that isn't `year`. */
export const dayName = (day, year) => dateText(day, { weekday: 'long', day: 'numeric', month: 'long', ...(yearOf(day) !== year && { year: 'numeric' }) });
/** "December 2026" */
export const monthName = (month) => dateText(`${month}-01`, { month: 'long', year: 'numeric' });
/** "Dec" */
export const monthShort = (month) => dateText(`${month}-01`, { month: 'short' });
/** "December". (The long name in Chinese is 十二月, which nobody writes beside 27日.) */
export const monthLong = (month) => dateText(`${month}-01`, { month: language().startsWith('zh') ? 'short' : 'long' });
/** "2026", or "2026年" */
export const yearName = (year) => dateText(`${year}-06-01`, { year: 'numeric' });
/** Monday (0) to Sunday (6): "M" as narrow, "Mon" as short, "Monday" as long. */
export const weekdayName = (i, width) => dateText(`2024-01-0${i + 1}`, { weekday: width }); // (that month began on a Monday)
