// Days as texts like "2026-12-27", and months as "2026-12": the same day everywhere, whatever the time zone. Nothing here
// touches the page.

// Someone who is still up at two is telling of the day before. As in Flashcards, a day ends at four in the morning.
export const DAY_ENDS = 4;

const two = (n) => String(n).padStart(2, '0');
const textOf = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
/** Noon of that day, here: a time that every day has, also when the clocks change. */
export const dateOf = (day) => {
  const [y, m, d = 1] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

/** The day it is at `now` (milliseconds). */
export function today(now) {
  const date = new Date(now);
  // (Not four hours less: on a night when the clocks change that is another time.)
  if (date.getHours() < DAY_ENDS) date.setDate(date.getDate() - 1);
  return textOf(date);
}
/** Whether that day is no longer the one in the calendar: it is past midnight, and before four. */
export const isLate = (now) => new Date(now).getHours() < DAY_ENDS;
export const monthOf = (day) => day.slice(0, 7);
export const yearOf = (day) => day.slice(0, 4);
export const dayIn = (day) => Number(day.slice(8, 10));

/** `n` days later, or earlier. */
export function addDays(day, n) {
  const date = dateOf(day);
  date.setDate(date.getDate() + n);
  return textOf(date);
}
/** `n` months later, or earlier. */
export function addMonths(month, n) {
  const date = dateOf(month);
  date.setMonth(date.getMonth() + n);
  return textOf(date).slice(0, 7);
}
/** The same day a month (12: a year) ago, or null when that month didn't have it. */
export function monthsBefore(day, n) {
  const other = `${addMonths(monthOf(day), -n)}-${day.slice(8, 10)}`;
  return textOf(dateOf(other)) === other ? other : null;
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
