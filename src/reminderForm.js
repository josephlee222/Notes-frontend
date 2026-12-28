// What the reminder window works with (components/ReminderDialog.jsx): the date and time in its field, how it repeats, and
// what the two make of the note's reminder. Without React, and loaded with the window only (it needs repeat.js).
//
// Times in here are what this device's clocks show, as if that were UTC (see repeat.js), and a way to repeat is
// { freq, every, days }, where days: null is the weekday of the date in the field and goes along with it.
import { deviceZone, momentOf, nextTime, parseRule, ringsAt, ruleText, wallOf } from './repeat';
import { ruleLabel, WEEKDAYS } from './repeatText';
import { t } from './i18n';

const DAY = 864e5;
const dayOf = (wall) => Math.floor(wall / DAY) * DAY;
const dateOf = (wall) => new Date(wall).getUTCDate();
/** The weekday of a time, 0 is Monday. */
export const weekdayOf = (wall) => (new Date(wall).getUTCDay() + 6) % 7;

// ---- The date and time ----

/** The last time the field takes (a rule goes no further). With it, browsers let nobody type a year of five or six digits. */
export const LAST = '2200-12-31T23:59';
const toField = (wall) => new Date(wall).toISOString().slice(0, 16);
/** What stands in the field as a time, or null when that isn't one. */
const read = (value) => {
  const wall = value && value <= LAST ? Date.parse(`${value}Z`) : NaN;
  return wall >= 0 ? wall : null;
};

/** The form with something else in the field. */
export const withValue = (form, value) => ({ ...form, value, at: read(value) ?? form.at });
/** The same for a moment (a Date). */
export const withMoment = (form, at) => withValue(form, toField(wallOf(at.getTime(), form.zone)));

// ---- How it repeats ----

const SIMPLE = {
  day: { freq: 'DAILY', every: 1, days: null },
  weekdays: { freq: 'WEEKLY', every: 1, days: WEEKDAYS },
  week: { freq: 'WEEKLY', every: 1, days: null },
  month: { freq: 'MONTHLY', every: 1, days: null },
  year: { freq: 'YEARLY', every: 1, days: null },
};
const SOMETHING_ELSE = { freq: 'WEEKLY', every: 2, days: null };
const wayOf = (form) => (form.repeat === 'custom' ? form.custom : form.repeat === 'own' ? form.own : SIMPLE[form.repeat]);

/** What there is to choose, as [{ key, label }]: called after the date in the field. */
export function choices(form) {
  const named = (key, way) => ({ key, label: ruleLabel(ruleOf(form, way)) });
  return [
    { key: 'none', label: t("Doesn't repeat") },
    ...Object.entries(SIMPLE).map(([key, way]) => named(key, way)),
    ...(form.own ? [named('own', form.own)] : []),
    { key: 'custom', label: t('Custom…') },
  ];
}

/** The form with another choice. "Custom" begins with what was chosen before it. */
export const withRepeat = (form, repeat) => ({ ...form, repeat, custom: repeat === 'custom' ? form.custom || wayOf(form) || SOMETHING_ELSE : form.custom });
/** The form with something else under "Custom": { freq } or { every }. */
export const withCustom = (form, change) => ({ ...form, custom: { ...form.custom, ...change } });

/** The weekdays that are on under "Custom". */
export const customDays = (form) => form.custom?.days || [weekdayOf(form.at)];
/** The form with a weekday turned on or off there. The last one stays. */
export function withDay(form, day) {
  const now = customDays(form);
  const days = now.includes(day) ? now.filter((d) => d !== day) : [...now, day].sort();
  return days.length ? withCustom(form, { days: onlyDay(days, form.at) ? null : days }) : form;
}
const onlyDay = (days, wall) => String(days) === String(weekdayOf(wall));

/** How often, as typed: 1 to 99, or null for anything else. */
export function readEvery(text) {
  const n = text.normalize('NFKC').trim(); // (with a Japanese keyboard digits may be wide)
  return /^[1-9]\d?$/.test(n) ? Number(n) : null;
}

/** The rule (see parseRule) that the form makes, or null when it doesn't repeat. */
export function ruleOf(form, way = wayOf(form)) {
  if (!way) return null;
  const { freq, every } = way;
  const days = freq === 'WEEKLY' ? way.days || [weekdayOf(form.at)] : [];
  const goesOn = countsOn(form, way);
  let day = dayOf(goesOn ? form.was.start : form.at);
  // Every 2 weeks on Monday, from a Saturday on: the first is that Monday, not the one a week later.
  if (days.length && !goesOn) while (!days.includes(weekdayOf(day))) day += DAY;
  return { freq, every, days, start: day + (form.at % DAY), zone: form.zone };
}

// Whether it goes on counting from the day it began. The field has the next time then, and to count from that one would
// turn the 31st into the 30th after April. Another number of weeks (days, months) counts from the date in the field: that is
// the one expected to ring. Only where a short month cut that date off, the day of the month is more important.
function countsOn({ was, first, at }, { freq, every }) {
  if (was?.freq !== freq || dayOf(at) !== dayOf(first)) return false;
  return was.every === every || (freq !== 'DAILY' && freq !== 'WEEKLY' && dateOf(was.start) !== dateOf(at));
}

/** Whether there are months, or years, without the day it rings on: it rings on their last day then. */
export function meetsShortMonths(form) {
  const rule = ruleOf(form);
  const start = new Date(rule?.start);
  return (rule?.freq === 'MONTHLY' && start.getUTCDate() > 28) || (rule?.freq === 'YEARLY' && start.getUTCDate() === 29 && start.getUTCMonth() === 1);
}

// ---- From a note, and back ----

/**
 * The form for a note's reminder, or for a new one in an hour.
 *   value, at      what is in the field, and the last time that could be read from it
 *   repeat         what is chosen: 'none', a key of SIMPLE, 'own' (the note's, when it is none of those) or 'custom'
 *   own, custom    those two ways to repeat
 *   was, first     the note's rule on this device's clocks, and the time the field began with: its next own one
 *   snoozed        until when, or null
 *   elsewhere      { at, zone } where the rule goes by other clocks than this device's
 */
export function formOf(note, now = Date.now(), zone = deviceZone()) {
  const at = Date.parse(note?.reminder_at);
  const rule = at ? parseRule(note.reminder_repeat) : null;
  const form = { value: '', at: 0, repeat: 'none', own: null, custom: null, was: null, first: null, snoozed: null, elsewhere: null, zone };
  if (!rule) return withMoment(form, new Date(at || now + 3600e3));

  const own = at > now && ringsAt(rule, at);
  const next = own ? at : nextTime(rule, Math.max(at, now));
  const there = wallOf(next, rule.zone);
  // (Where the clocks are the same the rule says the time: on the day they go forward it may ring an hour later.)
  const same = sameClocks(rule.zone, zone, next);
  const first = same ? dayOf(there) + (rule.start % DAY) : wallOf(next, zone);
  // On other clocks it may be another day, which can also be of another week: then it counts from the one shown.
  const shift = dayOf(first) - dayOf(there);
  const days = rule.days.map((d) => (d + shift / DAY + 7) % 7).sort();
  const way = { freq: rule.freq, every: rule.every, days: days.length && !onlyDay(days, first) ? days : null };
  const simple = Object.keys(SIMPLE).find((k) => ['freq', 'every', 'days'].every((x) => String(SIMPLE[k][x]) === String(way[x])));
  return {
    ...withValue(form, toField(first)),
    repeat: simple || 'own',
    own: simple ? null : way,
    was: { ...rule, days, start: shift && days.length ? first : dayOf(rule.start) + shift + (first % DAY), zone },
    first,
    snoozed: at > now && !own ? at : null,
    elsewhere: same ? null : { at: next, zone: rule.zone },
  };
}
const sameClocks = (a, b, at) => a === b || [at, at + 182 * DAY].every((x) => wallOf(x, a) === wallOf(x, b));

/** Whether a form says the same as when the window opened. */
export const unchanged = (form, begun) => form.value === begun.value && textOf(form) === textOf(begun);
const textOf = (form) => {
  const rule = ruleOf(form);
  return rule && ruleText(rule);
};

/** When it rings first, from the time in the field on, or null when that isn't to come (or isn't a time). */
export function firstRing(form, now = Date.now()) {
  const wall = read(form.value);
  if (wall === null) return null;
  const at = momentOf(wall, form.zone);
  const rule = ruleOf(form);
  return rule ? nextTime(rule, Math.max(at - 1, now)) : at > now ? at : null;
}

/** Whether that one is the very first (or it has been repeating for a while). */
export const isFirst = (form, now = Date.now()) => !(form.was && dayOf(form.at) === dayOf(form.first)) && momentOf(form.at, form.zone) > now;

/** What the note gets: { reminder_at, reminder_repeat }, or null when there is nothing to come. */
export function reminderOf(form, now = Date.now()) {
  const at = firstRing(form, now);
  return at === null ? null : { reminder_at: new Date(at).toISOString(), reminder_repeat: textOf(form) };
}
