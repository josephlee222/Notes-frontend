// What the sums in texts (expr.js), the blocks and the code all have: small helpers for numbers, texts, lists and days. A missing value never
// stops a screen: nothing counts as 0, as an empty text or as an empty list.
import { addDays as daysAfter, amount as withUnit, commas, compareText, dateOf, dateText, dayOf, dayText, daysBetween as between, intl, momentText, num, percent, relativeText, timeText, today } from 'notes-kit';

export { commas, compareText, dateText, dayOf, dayText, momentText, num, percent, relativeText, timeText, today };

const n = (v) => (Number.isFinite(+v) ? +v : 0);
const all = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : typeof v === 'object' ? Object.values(v) : [v]);
const text = (v) => (v == null ? '' : String(v));
const at = (item, field) => (field == null || field === '' ? item : item?.[field]);

// ---- Numbers
/** round(2.345, 1) is 2.3 */
export function round(value, digits = 0) {
  const by = 10 ** clamp(digits, -15, 15);
  return Math.round(+(n(value) * by).toPrecision(15)) / by;
}
export const floor = (value) => Math.floor(n(value));
export const ceil = (value) => Math.ceil(n(value));
export const abs = (value) => Math.abs(n(value));
/** The smallest of these, or of the numbers in a list. */
export const min = (...values) => values.flat().reduce((a, b) => Math.min(a, n(b)), Infinity);
export const max = (...values) => values.flat().reduce((a, b) => Math.max(a, n(b)), -Infinity);
/** A number kept between two others. */
export const clamp = (value, low, high) => Math.min(Math.max(n(value), n(low)), n(high));
/** A whole number from the one to the other, both included, by chance. */
export function random(from = 1, to = 6) {
  const [low, high] = [n(from), n(to)].sort((a, b) => a - b);
  return Math.floor(Math.random() * (high - low + 1)) + low;
}
/** What a text says as a number, 0 when it isn't one: number('12') */
export const number = (value) => n(typeof value === 'string' ? value.trim().replace(',', '.') : value);

/** A number with its unit, amount(3, 'day') is '3 days'. A unit that no language knows stands behind it as it is. */
export function amount(value, unit, options) {
  try {
    return withUnit(value, unit, options);
  } catch {
    return [num(value), text(unit)].filter(Boolean).join(' ');
  }
}

// ---- Texts
export const upper = (value) => text(value).toUpperCase();
export const lower = (value) => text(value).toLowerCase();
export const trim = (value) => text(value).trim();
/** How many letters a text has, or things a list. */
export const length = (value) => (Array.isArray(value) ? value.length : [...text(value)].length);
/** How many words a text has, in every language: Japanese and Chinese have no spaces to go by. */
export function words(value) {
  const plain = text(value);
  if (!globalThis.Intl?.Segmenter) return (plain.match(/[\p{L}\p{N}]+/gu) || []).length;
  let count = 0;
  for (const part of intl('Segmenter', { granularity: 'word' }).segment(plain)) if (part.isWordLike) count++;
  return count;
}
export const replace = (value, from, to) => text(value).split(text(from)).join(text(to));
/** Letters of a text by their place, the first is 1: letters('Notes', 1, 3) is 'Not' */
export const letters = (value, from = 1, to = from) => [...text(value)].slice(Math.max(n(from) - 1, 0), Math.max(n(to), 0)).join('');
/** A text cut into a list: split('a, b', ',') . Lines without a second value. */
export const split = (value, by = '\n') => text(value).split(text(by)).map((part) => part.trim()).filter(Boolean);
/** A list as one text, with what goes between, or the way the language writes lists. */
export const join = (list, by) => (by == null ? commas(all(list).map(text)) : all(list).join(text(by)));
/** Whether a text has another in it (capitals don't matter), or a list a thing. An empty text is in every other one. */
export const contains = (where, what) => (Array.isArray(where) ? where.some((item) => text(item) === text(what)) : lower(where).includes(lower(what)));
/** The word for one or for several: plural(3, 'book', 'books') */
export const plural = (count, one, several) => (n(count) === 1 ? one : several);
/** Whether there is nothing in it: no value, an empty text, an empty list. */
export const empty = (value) => length(value) === 0;

// ---- Lists
export const count = (list, field, ...value) => (field == null ? all(list).length : where(list, field, ...value).length);
export const sum = (list, field) => all(list).reduce((total, item) => total + n(at(item, field)), 0);
export const average = (list, field) => (all(list).length ? sum(list, field) / all(list).length : 0);
export const first = (list) => all(list)[0];
export const last = (list) => all(list).at(-1);
/** One of them by chance. */
export const pick = (list) => all(list)[Math.floor(Math.random() * all(list).length)];
/** All of them, in a new order by chance. */
export function shuffle(list) {
  const mixed = [...all(list)];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}
/** The things in order, by one of their fields: sorted(books, 'title'); true at the end for the other way round. */
export function sorted(list, field, down = false) {
  const way = down ? -1 : 1;
  return [...all(list)].sort((a, b) => {
    const [x, y] = [at(a, field), at(b, field)];
    return way * (typeof x === 'number' && typeof y === 'number' ? x - y : typeof x === 'boolean' ? x - y : compareText(text(x), text(y)));
  });
}
/** The things whose field is this: where(books, 'done', true). Without a value those that have something in it. A value that is missing, as in where(books, 'id', given()?.id), is that of none. */
export function where(list, field, ...wanted) {
  const [value] = wanted;
  const fits = !wanted.length ? (v) => !empty(v) && !!v : (v) => value !== undefined && text(v) === text(value);
  return all(list).filter((item) => fits(at(item, field)));
}
/** The first thing whose field is this. */
export const find = (list, field, ...value) => where(list, field, ...value)[0];
/** The last so many things: lastOf(week, 7) */
export const lastOf = (list, many) => (n(many) > 0 ? all(list).slice(-n(many)) : []);
/** The numbers from 1 to this one, as a list. */
export const upTo = (many) => Array.from({ length: Math.min(Math.max(n(many), 0), 10_000) }, (_, i) => i + 1);

// ---- Days: written 2026-12-30
const isDay = (day) => !!dateOf(text(day));
/** The day so many days later, or earlier with a minus. */
export function addDays(day, many) {
  const later = isDay(day) ? daysAfter(day, n(many)) : '';
  return isDay(later) ? later : ''; // (so many that no calendar has it)
}
/** How many days from one day to another. */
export const daysBetween = (from, to) => (isDay(from) && isDay(to) ? between(from, to) : 0);
/** The name of the day of the week: 'Wednesday', or 'Wed' with 'short'. */
export const weekday = (day = today(), size = 'long') => (isDay(day) ? dateText(day, { weekday: ['short', 'narrow'].includes(size) ? size : 'long' }) : '');
/** The number of the day in the week: 1 for Monday to 7 for Sunday. */
export const weekdayNumber = (day = today()) => (isDay(day) ? dateOf(day).getDay() || 7 : 0);
/** This moment, for dateText(), timeText(), momentText() and to keep. */
export const now = () => Date.now();
/** The hour it is, 0 to 23. */
export const hour = () => new Date().getHours();
/** The last so many days with today at the end, as a list. */
export const lastDays = (many = 7) => upTo(many).map((i, _, days) => daysAfter(today(), i - days.length));

/** The ones that sums in texts may use, by name. (Not those that go by chance: a text is worked out anew all the time.) */
const written = (write) => (d) => {
  try {
    return d == null || d === '' ? '' : write(d);
  } catch {
    return text(d); // (not a day)
  }
};
export const FUNCTIONS = {
  ...{ round, floor, ceil, abs, min, max, clamp, number, num: (v) => num(n(v)), percent: (v) => percent(n(v)), amount: (v, unit) => amount(n(v), unit) },
  ...{ upper, lower, trim, length, words, replace, letters, split, join, contains, plural, empty },
  ...{ count, sum, average, first, last, sorted, where, find, lastOf, upTo },
  ...{ today: () => today(), now, hour, addDays, daysBetween, weekday, weekdayNumber, lastDays, dayText: (d) => dayText(text(d)), dateText: written((d) => dateText(d)), timeText: written(timeText), momentText: written((d) => momentText(d)), relativeText: written((d) => relativeText(d)) },
  if: (test, yes, no) => (Array.isArray(test) ? test.length > 0 : !!test) ? yes : no,
};
