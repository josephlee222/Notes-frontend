// When to ask a card again: FSRS-6 (github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm) with its default
// weights, the schedule Anki and others use. For each card it keeps how long the memory lasts (`s`, stability: days
// until the chance of knowing it falls to 90%) and how hard the card is (`d`, 1 to 10), and asks again about when that
// chance is reached (or another one the person prefers, `keep`). New and forgotten cards first come back after minutes (the steps below), then after days.
//
// Pure: fsrs.test.js checks it against the numbers of ts-fsrs, the reference implementation.

export const AGAIN = 1;
export const HARD = 2;
export const GOOD = 3;
export const EASY = 4;

export const LEARNING = 1;
export const REVIEW = 2;
export const RELEARNING = 3;

const W = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425,
  0.0912, 0.0658, 0.1542,
];
const DECAY = -W[20];
const FACTOR = 0.9 ** (1 / DECAY) - 1;
const MAX_DAYS = 3650;

const MINUTE = 60;
const LEARN_STEPS = [1 * MINUTE, 10 * MINUTE];
const RELEARN_STEPS = [10 * MINUTE];

const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);

// ---- Days ------------------------------------------------------------------------------------------------------------

// A day ends at 4 in the morning, so studying after midnight still counts as the evening before.
const DAY_STARTS = 4;

/** The start of the day `at` is in, `plus` days later. Times are in seconds. */
export function dayStart(at, plus = 0) {
  const d = new Date(at * 1000);
  d.setHours(d.getHours() - DAY_STARTS);
  // (Through the date, not by adding 24 hours: some days have 23 or 25.)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus, DAY_STARTS).getTime() / 1000;
}

/** The day `at` is in as 'YYYY-MM-DD'. */
export function dayOf(at) {
  const d = new Date(dayStart(at) * 1000);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

/** Whole days from one time to another, by the calendar. */
export const daysBetween = (from, to) => Math.max(0, Math.round((dayStart(to) - dayStart(from)) / 86400));

// ---- Memory ----------------------------------------------------------------------------------------------------------

/** The chance of still knowing a card `t` days after it was last asked. */
export const recall = (t, s) => (1 + (FACTOR * t) / s) ** DECAY;

const firstDifficulty = (g) => W[4] - Math.exp((g - 1) * W[5]) + 1;

function remember(card, g, t) {
  if (!card) return { s: W[g - 1], d: clamp(firstDifficulty(g), 1, 10) };
  const { s, d } = card;
  let next;
  if (t === 0) {
    // Again on the same day.
    const grow = s ** -W[19] * Math.exp(W[17] * (g - 3 + W[18]));
    next = s * (g >= HARD ? Math.max(grow, 1) : grow);
  } else {
    const r = recall(t, s);
    next =
      g === AGAIN
        ? Math.min(W[11] * d ** -W[12] * ((s + 1) ** W[13] - 1) * Math.exp((1 - r) * W[14]), s / Math.exp(W[17] * W[18]))
        : s * (1 + Math.exp(W[8]) * (11 - d) * s ** -W[9] * (Math.exp((1 - r) * W[10]) - 1) * (g === HARD ? W[15] : 1) * (g === EASY ? W[16] : 1));
  }
  const harder = d - (W[6] * (g - 3) * (10 - d)) / 9;
  return { s: clamp(next, 0.001, 36500), d: clamp(W[7] * firstDifficulty(EASY) + (1 - W[7]) * harder, 1, 10) };
}

// ---- Schedule --------------------------------------------------------------------------------------------------------

/** How likely people want to know a card when it comes back. 90% is what stability is measured by. */
export const KEEP = 0.9;
const daysFor = (s, keep) => clamp(Math.round((s * (keep ** (1 / DECAY) - 1)) / FACTOR), 1, MAX_DAYS);

/** Cards learnt together would come back together for good; this moves each by a little, the same way every time. */
function spread(days, seed, elapsed) {
  if (seed == null || days < 2.5) return days;
  let room = 1;
  for (const [from, to, share] of [[2.5, 7, 0.15], [7, 20, 0.1], [20, Infinity, 0.05]]) room += share * Math.max(Math.min(days, to) - from, 0);
  let lo = Math.max(2, Math.round(days - room));
  const hi = Math.min(Math.round(days + room), MAX_DAYS);
  if (days > elapsed) lo = Math.max(lo, elapsed + 1);
  lo = Math.min(lo, hi);
  return Math.floor(seed * (hi - lo + 1) + lo);
}

/**
 * What becomes of a card for each answer: [again, hard, good, easy], each { state, step, due, last, s, d, reps, lapses,
 * days }. `card` is null when it is new; `now` in seconds; `seed` (0 to 1) moves the days a little; `keep` is the chance
 * of knowing it to wait for: a higher one asks more often. A learning card's `due` is a time, `days` later cards are due
 * from the start of that day.
 */
export function outcomes(card, now, seed, keep = KEEP) {
  const t = card ? daysBetween(card.last, now) : 0;
  const steps = card && card.state !== LEARNING ? RELEARN_STEPS : LEARN_STEPS;
  const all = [AGAIN, HARD, GOOD, EASY].map((g) => ({
    ...remember(card, g, t),
    last: now,
    reps: (card?.reps || 0) + 1,
    lapses: (card?.lapses || 0) + (card?.state === REVIEW && g === AGAIN ? 1 : 0),
  }));
  const days = all.map((c) => spread(daysFor(c.s, keep), seed, t));
  const soon = (c, secs, step) => Object.assign(c, { state: card && card.state !== LEARNING ? RELEARNING : LEARNING, step, due: now + secs, days: 0 });
  const later = (c, n) => Object.assign(c, { state: REVIEW, step: 0, due: dayStart(now, n), days: n });

  if (card?.state === REVIEW) {
    soon(all[0], steps[0], 0);
    // A better answer never comes back sooner.
    const hard = Math.min(days[1], days[2]);
    const good = Math.max(days[2], hard + 1);
    later(all[1], hard);
    later(all[2], good);
    later(all[3], Math.max(days[3], good + 1));
    return all;
  }
  const step = Math.min(card?.step || 0, steps.length - 1);
  soon(all[0], steps[0], 0);
  soon(all[1], steps.length === 1 ? steps[0] * 1.5 : Math.round((steps[0] + steps[1]) / 2 / MINUTE) * MINUTE, step);
  if (step + 1 < steps.length) soon(all[2], steps[step + 1], step + 1);
  else later(all[2], days[2]);
  later(all[3], Math.max(days[3], all[2].days + 1));
  return all;
}

/** The memory of a card the person says they know already: well learnt, and asked once in the next one to three months to
 *  be sure. `seed` spreads a lot of them over those months. */
export function known(now, seed) {
  return { state: REVIEW, step: 0, due: dayStart(now, 30 + Math.floor(seed * 60)), last: now, s: 60, d: 5, reps: 1, lapses: 0 };
}
