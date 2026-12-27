// The numbers of a month and a year, from their days: [{ day, mood, words }].
import { weekdayOf } from './days.js';
import { MOODS } from './moods.js';

/** How many days of each mood: Map(mood id -> days). */
export function tally(days) {
  const out = new Map(MOODS.map((m) => [m.id, 0]));
  for (const { mood } of days) out.set(mood, out.get(mood) + 1);
  return out;
}

/** Monday to Sunday: { days, mean } each. The mean is a place in MOODS, from 1 on (a mood's id is only its name), or null
 *  without a day. */
export function weekdays(days) {
  const all = Array.from({ length: 7 }, () => []);
  for (const { day, mood } of days) all[weekdayOf(day)].push(MOODS.findIndex((m) => m.id === mood) + 1);
  return all.map((moods) => ({ days: moods.length, mean: moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null }));
}

// Before a weekday is called the best one: every weekday this often, and this much better than the next.
const ENOUGH = 3;
const CLEARLY = 0.3;
/** The weekday (0 for Monday) that is clearly better than the others, or null while that would only be chance. */
export function brightest(week) {
  if (week.some((w) => w.days < ENOUGH)) return null;
  const order = week.map((w, i) => ({ i, mean: w.mean })).sort((a, b) => b.mean - a.mean);
  return order[0].mean - order[1].mean >= CLEARLY ? order[0].i : null;
}
