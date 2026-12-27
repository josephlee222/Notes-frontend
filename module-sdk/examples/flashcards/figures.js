// The numbers of the statistics view (stats.js), worked out from the days that were studied.
import { streak } from './decks.js';
import { dayOf, dayStart } from './fsrs.js';

const HOUR = 3600;
const WEEKS = 53;
const RECENT = 30; // days that "remembered" looks at

/** What the days say: { answers, seconds } today, the row of days, the share remembered lately (null without reviews),
 *  the best row, and every day of the last `weeks` weeks as { at, answers, fresh, seconds }, from a Monday on; null for
 *  days to come. */
export function figures(days, at, weeks = WEEKS) {
  const [answers = 0, , , , seconds = 0] = days[dayOf(at)] || [];
  let [known, asked] = [0, 0];
  for (let i = 0; i < RECENT; i++) {
    const [, , right = 0, reviews = 0] = days[dayOf(dayStart(at, -i) + HOUR)] || [];
    known += right;
    asked += reviews;
  }
  const monday = -((new Date(dayStart(at) * 1000).getDay() + 6) % 7);
  const grid = Array.from({ length: weeks * 7 }, (_, i) => {
    const plus = monday - (weeks - 1) * 7 + i;
    if (plus > 0) return null;
    const day = dayStart(at, plus) + HOUR;
    const [a = 0, fresh = 0, , , secs = 0] = days[dayOf(day)] || [];
    return { at: day, answers: a, fresh, seconds: secs };
  });
  let best = 0;
  let run = 0;
  let before = null;
  for (const key of Object.keys(days).sort()) {
    const [y, m, d] = key.split('-').map(Number);
    const day = Date.UTC(y, m - 1, d) / 86400_000;
    run = day - before === 1 ? run + 1 : 1;
    before = day;
    best = Math.max(best, run);
  }
  return { answers, seconds, row: streak(days, at), best, remembered: asked ? known / asked : null, asked, grid };
}

/** A day's shade, 0 to 4, against the other days: a few long days don't make all others pale. */
export function shades(grid) {
  const all = grid.filter((d) => d?.answers).map((d) => d.answers).sort((a, b) => a - b);
  const at = (share) => all[Math.min(all.length - 1, Math.floor(all.length * share))];
  const steps = [at(0.25), at(0.5), at(0.75)];
  return (answers) => (!answers ? 0 : 1 + steps.filter((s, i) => answers > s || (i === 0 && all.length < 4)).length);
}
