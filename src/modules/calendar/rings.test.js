import { describe, expect, it } from 'vitest';
import { ringsBetween } from './rings';

const note = (id, reminder_at, what, start = '20261207T090000') => ({ id, reminder_at, reminder_repeat: what ? `${what};DTSTART=${start};TZID=Asia/Singapore` : null });
const day = (d) => Date.parse(`${d}T00:00+08:00`);
const rings = (notes, from, to) => ringsBetween(notes, day(from), day(to)).map(({ n, at }) => `${n.id} ${new Date(at + 8 * 3600e3).toISOString().slice(5, 16)}`);

describe('the times in a month of the calendar', () => {
  it('has the next time of a reminder and all the later ones', () => {
    const notes = [note('once', '2026-12-30T01:00:00Z'), note('weekly', '2026-12-28T01:00:00Z', 'FREQ=WEEKLY;BYDAY=MO')];
    expect(rings(notes, '2026-11-30', '2027-01-04')).toEqual(['once 12-30T09:00', 'weekly 12-28T09:00']);
    expect(rings(notes, '2026-12-28', '2027-01-19')).toEqual(['once 12-30T09:00', 'weekly 12-28T09:00', 'weekly 01-04T09:00', 'weekly 01-11T09:00', 'weekly 01-18T09:00']);
    expect(rings(notes, '2027-02-01', '2027-02-09')).toEqual(['weekly 02-01T09:00', 'weekly 02-08T09:00']);
  });
  it('has the time it is snoozed to and then its own', () =>
    expect(rings([note('daily', '2026-12-28T04:30:00Z', 'FREQ=DAILY')], '2026-12-28', '2026-12-31')).toEqual(['daily 12-28T12:30', 'daily 12-29T09:00', 'daily 12-30T09:00']));
  it('shows both when they are on one day', () =>
    expect(rings([note('daily', '2026-12-28T23:30:00Z', 'FREQ=DAILY')], '2026-12-29', '2026-12-30')).toEqual(['daily 12-29T07:30', 'daily 12-29T09:00']));
  it('has none before the first', () => expect(rings([note('later', '2027-03-01T01:00:00Z', 'FREQ=DAILY', '20270301T090000')], '2026-12-28', '2027-02-08')).toEqual([]));
  it('takes a rule it cannot read as none, and a time that is none as nothing', () =>
    expect(rings([note('odd', '2026-12-28T01:00:00Z', 'FREQ=HOURLY'), note('bad', 'soon', 'FREQ=DAILY')], '2026-12-28', '2027-01-04')).toEqual(['odd 12-28T09:00']));
});
