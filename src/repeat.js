// Reminders that repeat: how a rule is written, and when it rings.
//
// A rule is one line of iCalendar's own words (RFC 5545), kept in reminder_repeat next to reminder_at, the time it rings
// next:
//
//     FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH;DTSTART=20261228T090000;TZID=Asia/Singapore
//
// DTSTART, on the clocks of TZID, is the day the rule counts from and the time of day it rings at, whatever summer time
// does. It also says the day of a monthly or yearly one; in a month without that day it rings on the last (iCalendar would
// skip the month). The API has the same in app/repeat.py, and both are held to the same cases (repeat.cases.json).
//
// Loaded when a note repeats or its reminder is opened, not with the app: import() it.

const DAY = 864e5;
const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const RULE = /^FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(?:;INTERVAL=([1-9]\d?))?(?:;BYDAY=([A-Z]{2}(?:,[A-Z]{2}){0,6}))?;DTSTART=(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)00;TZID=([\w+/-]{1,64})$/;
const pad = (n, to = 2) => String(n).padStart(to, '0');

/** A rule as { freq, every, days, start, zone }, or null when the text isn't one. days: of a weekly one, 0 is Monday.
 *  start: as if the clocks of the zone showed UTC. */
export function parseRule(text) {
  const m = RULE.exec(text || '');
  if (!m) return null;
  const [y, mo, d, h, min] = m.slice(4, 9).map(Number);
  const start = Date.UTC(y, mo - 1, d, h, min);
  const days = m[3] ? [...new Set(m[3].split(','))].map((s) => DAYS.indexOf(s)).sort() : [];
  if (days.includes(-1) || (m[1] === 'WEEKLY') !== !!days.length || y < 1970 || y > 2200 || h > 23 || min > 59 || new Date(start).getUTCDate() !== d || !clockOf(m[9])) return null;
  return { freq: m[1], every: Number(m[2] || 1), days, start, zone: m[9] };
}

export function ruleText({ freq, every, days, start, zone }) {
  const s = new Date(start);
  const at = `${pad(s.getUTCFullYear(), 4)}${pad(s.getUTCMonth() + 1)}${pad(s.getUTCDate())}T${pad(s.getUTCHours())}${pad(s.getUTCMinutes())}00`;
  return [`FREQ=${freq}`, every > 1 && `INTERVAL=${every}`, freq === 'WEEKLY' && `BYDAY=${days.map((d) => DAYS[d]).join(',')}`, `DTSTART=${at}`, `TZID=${zone}`].filter(Boolean).join(';');
}

// ---- Clocks ----

const clocks = new Map(); // zone -> its DateTimeFormat, or null where this browser doesn't know it
function clockOf(zone) {
  if (!clocks.has(zone)) {
    let clock = null;
    try {
      clock = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    } catch {
      /* an old browser, or not a zone */
    }
    clocks.set(zone, clock);
  }
  return clocks.get(zone);
}

/** What the clocks of a zone show at a moment, as if they showed UTC. */
export function wallOf(at, zone) {
  const p = Object.fromEntries(clockOf(zone).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
const ahead = (at, zone) => wallOf(at, zone) - Math.floor(at / 1000) * 1000;

// The same at midnight UTC of a day, kept: asking the browser takes long, and a month in the calendar has thousands of times.
const kept = new Map();
function aheadOn(day, zone) {
  const key = `${day} ${zone}`;
  if (!kept.has(key)) kept.set(key, ahead(day * DAY, zone));
  return kept.get(key);
}

/** When the clocks of a zone show that time: the first of two, and an hour later when they skip it. */
export function momentOf(wall, zone) {
  const day = Math.floor(wall / DAY);
  const before = aheadOn(day - 1, zone);
  const after = aheadOn(day + 2, zone);
  if (before === after || ahead(wall - before, zone) === before || ahead(wall - after, zone) !== after) return wall - before;
  return wall - after;
}

/** The zone this device is in. (Some can't tell its name: then one with the same clocks now, to the hour.) */
export function deviceZone() {
  const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone && zone !== 'Etc/Unknown' && clockOf(zone)) return zone;
  const hours = Math.round(new Date().getTimezoneOffset() / 60);
  return hours ? `Etc/GMT${hours > 0 ? '+' : ''}${hours}` : 'UTC';
}

// ---- When it rings ----

// The days the rule rings on (their midnights, as if UTC), from the day `first` on, without end.
function* daysFrom({ freq, every, days, start }, first) {
  const day0 = Math.floor(start / DAY) * DAY;
  first = Math.max(first, day0);
  if (freq === 'DAILY') {
    for (let day = day0 + Math.ceil((first - day0) / DAY / every) * every * DAY; ; day += every * DAY) yield day;
  } else if (freq === 'WEEKLY') {
    const week0 = day0 - ((new Date(day0).getUTCDay() + 6) % 7) * DAY; // weeks start on Monday
    for (let week = week0 + Math.floor((first - week0) / DAY / 7 / every) * every * 7 * DAY; ; week += every * 7 * DAY) {
      for (const d of days) if (week + d * DAY >= first) yield week + d * DAY;
    }
  } else {
    const step = every * (freq === 'YEARLY' ? 12 : 1);
    const [s, f] = [new Date(day0), new Date(first)];
    const months = (f.getUTCFullYear() - s.getUTCFullYear()) * 12 + f.getUTCMonth() - s.getUTCMonth();
    for (let m = s.getUTCMonth() + Math.floor(months / step) * step; ; m += step) {
      const last = new Date(Date.UTC(s.getUTCFullYear(), m + 1, 0)).getUTCDate();
      const day = Date.UTC(s.getUTCFullYear(), m, Math.min(s.getUTCDate(), last));
      if (day >= first) yield day;
    }
  }
}

function* timesFrom(rule, at) {
  const first = Math.floor(wallOf(at, rule.zone) / DAY) * DAY - DAY;
  let last;
  for (const day of daysFrom(rule, first)) {
    const time = momentOf(day + (rule.start % DAY), rule.zone);
    if (time !== last) yield (last = time); // (a zone that crossed the date line left a day out)
  }
}

/** The first time the rule rings after a moment. */
export function nextTime(rule, after) {
  for (const at of timesFrom(rule, after)) if (at > after) return at;
}

/** Its times from one moment up to, but not at, another. */
export function timesBetween(rule, from, to) {
  const out = [];
  for (const at of timesFrom(rule, from)) {
    if (at >= to) return out;
    if (at >= from) out.push(at);
  }
}

/** The last time it rang up to a moment, or null. */
export function lastTime(rule, upTo) {
  const longest = rule.every * { DAILY: 1, WEEKLY: 7, MONTHLY: 31, YEARLY: 366 }[rule.freq] + 7;
  return timesBetween(rule, upTo - longest * DAY, upTo + 1).pop() ?? null;
}

/** Whether a moment is one of its times (and not one the reminder was moved or snoozed to). */
export const ringsAt = (rule, at) => nextTime(rule, at - 1000) === at;
