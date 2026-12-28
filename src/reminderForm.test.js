import { describe, expect, it } from 'vitest';
import { choices, customDays, firstRing, formOf, isFirst, meetsShortMonths, readEvery, reminderOf, ruleOf, unchanged, withCustom, withDay, withMoment, withRepeat, withValue } from './reminderForm';
import { ruleText } from './repeat';

const HERE = 'Asia/Singapore';
const NOW = Date.parse('2026-12-28T10:00:00+08:00'); // a Monday
const rule = (what, start = '20261228T090000', zone = HERE) => `${what};DTSTART=${start};TZID=${zone}`;
const open = (reminder_at, reminder_repeat, now = NOW, zone = HERE) => formOf({ reminder_at: reminder_at && new Date(reminder_at).toISOString(), reminder_repeat }, now, zone);
const empty = (value) => withValue(formOf(null, NOW, HERE), value);
const labels = (form) => Object.fromEntries(choices(form).map((c) => [c.key, c.label.replace('December 31', '31 December')]));
const here = (at) => at && new Date(at + 8 * 3600e3).toISOString().slice(0, 16);
const saved = (form, now = NOW) => {
  const r = reminderOf(form, now);
  return r && [here(Date.parse(r.reminder_at)), r.reminder_repeat];
};

describe('a new reminder', () => {
  it('is in an hour and rings once', () => {
    const form = formOf({ reminder_at: null }, NOW + 25e3, HERE);
    expect([form.value, form.repeat]).toEqual(['2026-12-28T11:00', 'none']);
    expect(saved(form)).toEqual(['2026-12-28T11:00', null]);
  });
  it('offers ways to repeat that are called after the date', () => {
    expect(labels(empty('2026-12-31T09:00'))).toEqual({
      none: "Doesn't repeat",
      day: 'Every day',
      weekdays: 'Every weekday',
      week: 'Every week on Thursday',
      month: 'Every month on day 31',
      year: 'Every year on 31 December',
      custom: 'Custom…',
    });
    expect(labels(empty('2027-01-02T09:00')).week).toBe('Every week on Saturday');
  });
  it('keeps those names while the date is being typed', () => {
    const typing = withValue(empty('2026-12-31T09:00'), '');
    expect(labels(typing).week).toBe('Every week on Thursday');
    expect(saved(typing)).toBe(null);
  });
  it.each(['0002-12-31T09:00', '2201-01-01T00:00', '10000-01-01T00:00', '2026-12-31T'])('takes no date like %s', (value) => {
    expect(saved(empty(value))).toBe(null);
    expect(saved(withRepeat(empty(value), 'day'))).toBe(null);
  });
  it('is refused when it is in the past and rings once', () => {
    expect(saved(empty('2026-12-28T10:00'))).toBe(null);
    expect(saved(empty('2026-12-28T10:01'))).toEqual(['2026-12-28T10:01', null]);
  });
  it('takes a time offered with one tap', () => expect(withMoment(empty(''), new Date('2026-12-28T18:00:59+08:00')).value).toBe('2026-12-28T18:00'));
});

describe('what the rule is, and when it rings first', () => {
  const says = (value, repeat) => saved(withRepeat(empty(value), repeat));
  it('begins at the time chosen', () => {
    expect(says('2026-12-31T09:00', 'day')).toEqual(['2026-12-31T09:00', rule('FREQ=DAILY', '20261231T090000')]);
    expect(says('2026-12-31T09:00', 'week')).toEqual(['2026-12-31T09:00', rule('FREQ=WEEKLY;BYDAY=TH', '20261231T090000')]);
    expect(says('2026-12-31T09:00', 'month')).toEqual(['2026-12-31T09:00', rule('FREQ=MONTHLY', '20261231T090000')]);
    expect(says('2026-12-31T09:00', 'year')).toEqual(['2026-12-31T09:00', rule('FREQ=YEARLY', '20261231T090000')]);
  });
  it('begins on Monday for "Every weekday" on a Saturday', () => {
    const form = withRepeat(empty('2027-01-02T09:00'), 'weekdays');
    expect(here(firstRing(form, NOW))).toBe('2027-01-04T09:00');
    expect(isFirst(form, NOW)).toBe(true);
  });
  it('counts its weeks from the first day it rings on', () => {
    let form = withRepeat(empty('2027-01-02T09:00'), 'custom');
    form = withDay(withDay(form, 0), 5);
    expect(saved(form)).toEqual(['2027-01-04T09:00', rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO', '20270104T090000')]);
  });
  it('may count from a day in the past', () => {
    const form = withRepeat(empty('2026-01-31T09:00'), 'month');
    expect(saved(form)).toEqual(['2026-12-31T09:00', rule('FREQ=MONTHLY', '20260131T090000')]);
    expect(isFirst(form, NOW)).toBe(false);
    expect(says('2026-12-28T10:00', 'day')[0]).toBe('2026-12-29T10:00'); // this very minute has begun
  });
  it('warns of months and years without that day', () => {
    const warns = (value, repeat) => meetsShortMonths(withRepeat(empty(value), repeat));
    expect(['2027-01-28', '2027-01-29', '2027-01-30', '2027-01-31'].map((d) => warns(`${d}T09:00`, 'month'))).toEqual([false, true, true, true]);
    expect([warns('2028-02-29T09:00', 'year'), warns('2027-01-29T09:00', 'year'), warns('2027-01-31T09:00', 'week'), warns('2027-01-31T09:00', 'none')]).toEqual([true, false, false, false]);
  });
});

describe('Custom', () => {
  const custom = (value) => withRepeat(empty(value), 'custom');
  const text = (form) => ruleText(ruleOf(form)).split(';DTSTART')[0];
  it('begins with every 2 weeks, or with what was chosen before', () => {
    expect(text(custom('2026-12-31T09:00'))).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=TH');
    expect(text(withRepeat(withRepeat(empty('2026-12-31T09:00'), 'weekdays'), 'custom'))).toBe('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR');
  });
  it('is still there after another choice', () => {
    const form = withCustom(custom('2026-12-31T09:00'), { freq: 'MONTHLY', every: 3 });
    expect(text(withRepeat(withRepeat(form, 'day'), 'custom'))).toBe('FREQ=MONTHLY;INTERVAL=3');
  });
  it('goes along with the weekday of the date until days are chosen', () => {
    let form = withValue(custom('2026-12-31T09:00'), '2027-01-01T09:00');
    expect(customDays(form)).toEqual([4]);
    form = withValue(withDay(form, 0), '2027-01-02T09:00');
    expect(customDays(form)).toEqual([0, 4]);
    expect(saved(form)[0]).toBe('2027-01-04T09:00');
  });
  it('keeps the last day', () => {
    const form = withDay(withDay(custom('2026-12-31T09:00'), 0), 3);
    expect(customDays(form)).toEqual([0]);
    expect(withDay(form, 0)).toBe(form);
    expect(customDays(withDay(custom('2026-12-31T09:00'), 3))).toEqual([3]);
  });
  it('reads a number from 1 to 99', () => {
    expect(['1', '99', ' 7 ', '１２'].map(readEvery)).toEqual([1, 99, 7, 12]);
    expect(['', '0', '100', '1.5', '-1', '1e', 'x', '02'].map(readEvery)).toEqual(Array(8).fill(null));
  });
});

describe('a note that repeats', () => {
  it('shows its next time and what it is called', () => {
    const daily = open('2026-12-29T09:00+08:00', rule('FREQ=DAILY'));
    expect([daily.value, daily.repeat, daily.own, daily.snoozed, daily.elsewhere]).toEqual(['2026-12-29T09:00', 'day', null, null, null]);
    expect(open('2026-12-29T09:00+08:00', rule('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR')).repeat).toBe('weekdays');
    expect(open('2027-01-04T09:00+08:00', rule('FREQ=WEEKLY;BYDAY=MO')).repeat).toBe('week');
    expect(isFirst(daily, NOW)).toBe(false);
  });
  it('shows a rule of its own as a choice, and under Custom', () => {
    const form = open('2026-12-31T09:00+08:00', rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH'));
    expect(form.repeat).toBe('own');
    expect(labels(form).own).toBe('Every 2 weeks on Mon and Thu');
    expect(withRepeat(form, 'custom').custom).toEqual({ freq: 'WEEKLY', every: 2, days: [0, 3] });
    expect(unchanged(withRepeat(form, 'custom'), form)).toBe(true);
    expect(unchanged(withDay(withRepeat(form, 'custom'), 1), form)).toBe(false);
  });
  it('shows its next own time while it is snoozed, and until when that is', () => {
    const until = '2026-12-28T12:30+08:00';
    const form = open(until, rule('FREQ=DAILY'));
    expect([form.value, form.snoozed]).toEqual(['2026-12-29T09:00', Date.parse(until)]);
    expect(open('2026-12-31T12:30+08:00', rule('FREQ=DAILY')).value).toBe('2027-01-01T09:00'); // that is when it goes on
  });
  it('shows the next one also when it waits to move on', () => {
    const form = open('2026-12-28T09:00+08:00', rule('FREQ=DAILY'));
    expect([form.value, form.snoozed]).toEqual(['2026-12-29T09:00', null]);
  });
  it('is unchanged until something else is in the form, also when that was changed back', () => {
    const form = open('2026-12-29T09:00+08:00', rule('FREQ=DAILY'));
    expect(unchanged(form, form)).toBe(true);
    const later = withValue(form, '2026-12-29T09:30');
    expect(unchanged(later, form)).toBe(false);
    expect(unchanged(withValue(later, '2026-12-29T09:00'), form)).toBe(true);
    expect(unchanged(withRepeat(form, 'none'), form)).toBe(false);
    expect(saved(withRepeat(form, 'none'))).toEqual(['2026-12-29T09:00', null]);
  });

  it('keeps counting from its day when only the time of day changes', () => {
    const april = Date.parse('2027-04-02T10:00+08:00');
    const monthly = open('2027-04-30T09:00+08:00', rule('FREQ=MONTHLY', '20261231T090000'), april);
    expect(labels(monthly).month).toBe('Every month on day 31');
    expect(meetsShortMonths(monthly)).toBe(true);
    expect(saved(withValue(monthly, '2027-04-30T10:00'), april)).toEqual(['2027-04-30T10:00', rule('FREQ=MONTHLY', '20261231T100000')]);
    const fortnightly = open('2027-01-11T09:00+08:00', rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO'));
    expect(saved(withValue(fortnightly, '2027-01-11T08:00'))).toEqual(['2027-01-11T08:00', rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO', '20261228T080000')]);
  });
  it('keeps its weeks when other days are chosen', () => {
    const form = withRepeat(open('2026-12-31T09:00+08:00', rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH')), 'custom');
    expect(saved(withDay(form, 3))[0]).toBe('2027-01-11T09:00'); // not the 4th
  });
  it('counts from the date in the field when that or the way it repeats is another', () => {
    const april = Date.parse('2027-04-02T10:00+08:00');
    const monthly = open('2027-04-30T09:00+08:00', rule('FREQ=MONTHLY', '20261231T090000'), april);
    expect(saved(withValue(monthly, '2027-05-15T09:00'), april)).toEqual(['2027-05-15T09:00', rule('FREQ=MONTHLY', '20270515T090000')]);
    expect(labels(monthly).year).toMatch(/30/);
    const fortnightly = withRepeat(open('2027-01-11T09:00+08:00', rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO')), 'custom');
    expect(saved(withCustom(fortnightly, { every: 3 }))).toEqual(['2027-01-11T09:00', rule('FREQ=WEEKLY;INTERVAL=3;BYDAY=MO', '20270111T090000')]);
  });
  it('stays on the 31st when it is to ring in other months', () => {
    const april = Date.parse('2027-04-02T10:00+08:00');
    const form = withRepeat(open('2027-04-30T09:00+08:00', rule('FREQ=MONTHLY', '20261231T090000'), april), 'custom');
    expect(saved(withCustom(form, { every: 2 }), april)).toEqual(['2027-04-30T09:00', rule('FREQ=MONTHLY;INTERVAL=2', '20261231T090000')]);
  });
});

describe('a rule that goes by other clocks', () => {
  // 5:00 on Mondays in Tokyo is 20:00 on Sundays in London.
  const tokyo = rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH', '20261228T050000', 'Asia/Tokyo');
  const form = () => open('2026-12-30T20:00Z', tokyo, Date.parse('2026-12-28T10:00Z'), 'Europe/London');
  it('is shown on the clocks here, with the zone it goes by', () => {
    expect([form().value, form().elsewhere.zone]).toEqual(['2026-12-30T20:00', 'Asia/Tokyo']);
    expect(labels(form()).own).toBe('Every 2 weeks on Wed and Sun');
    expect(unchanged(form(), form())).toBe(true);
  });
  it('goes by the clocks here once something is changed', () => {
    expect(reminderOf(withValue(form(), '2026-12-30T21:00'), Date.parse('2026-12-28T10:00Z'))).toEqual({
      reminder_at: '2026-12-30T21:00:00.000Z',
      reminder_repeat: rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=WE,SU', '20261230T210000', 'Europe/London'),
    });
  });
  it('counts from the day shown here when that is of another month', () => {
    const first = open('2027-03-31T20:00-04:00', rule('FREQ=MONTHLY', '20270301T080000'), Date.parse('2027-03-09T10:00-05:00'), 'America/New_York');
    expect([first.value, labels(first).month]).toEqual(['2027-03-31T20:00', 'Every month on day 31']);
    expect(new Date(firstRing(first, Date.parse('2027-03-09T10:00-05:00'))).toISOString()).toBe('2027-04-01T00:00:00.000Z');
  });
  it('says nothing where the clocks are the same', () => expect(open('2026-12-29T09:00+08:00', rule('FREQ=DAILY', undefined, 'Asia/Manila')).elsewhere).toBe(null));
  it('says so where they are the same in winter only', () => expect(open('2026-12-29T09:00Z', rule('FREQ=DAILY', undefined, 'Atlantic/Reykjavik'), NOW, 'Europe/London').elsewhere.zone).toBe('Atlantic/Reykjavik'));
});

it('keeps the time of the rule on a day when the clocks skip it', () => {
  // 2:30 doesn't exist in Berlin on 28 March 2027: it rings at 3:30.
  const berlin = rule('FREQ=DAILY', '20270301T023000', 'Europe/Berlin');
  const form = open('2027-03-28T01:30Z', berlin, Date.parse('2027-03-27T12:00Z'), 'Europe/Berlin');
  expect([form.value, form.snoozed]).toEqual(['2027-03-28T02:30', null]);
  expect(new Date(firstRing(form, Date.parse('2027-03-27T12:00Z'))).toISOString()).toBe('2027-03-28T01:30:00.000Z');
});
