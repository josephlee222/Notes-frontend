import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { nextText, rangText, ringAt, snoozedText, wentOnFrom } from './ring';

// Written without a zone: these hold wherever the tests run.
const time = (text) => Date.parse(text);
const DAILY = 'FREQ=DAILY;DTSTART=20261201T090000;TZID=UTC';
const iso = (at) => new Date(at).toISOString();
const P = Date.parse('2026-12-28T09:00:00Z');
const NEXT = Date.parse('2026-12-29T09:00:00Z');
const MINUTE = 60e3;

describe('which ring the bar is about', () => {
  const none = { at: null };
  const once = { reminder_at: iso(P) };
  const daily = { reminder_at: iso(NEXT), reminder_repeat: DAILY };
  it.each([
    ['none before its time', once, none, P - 1, null],
    ['the one that has passed', once, none, P, P],
    ['none without a reminder', { reminder_at: null }, none, P, null],
    ['none after Done', once, { at: P, done: true }, P + 1, null],
    ['the next one, although the last is done', once, { at: P - MINUTE, done: true }, P + 1, P],
    ['none of one that went on', daily, none, P + 1, null],
    ['the one that the page heard of', daily, { at: P }, P + 1, P],
    ['a newer one than the page heard of', daily, { at: P }, NEXT, NEXT],
    ['the one of today where the note was not looked at for days', { ...daily, reminder_at: iso(P - 72 * 60 * MINUTE) }, none, P + 1, P],
    ['the one of the notification, although this device has an older time', { ...daily, reminder_at: iso(P - 72 * 60 * MINUTE) }, { at: P + 60 * MINUTE }, P + 61 * MINUTE, P + 60 * MINUTE],
    ['the one it was snoozed to', { ...daily, reminder_at: iso(P + 60 * MINUTE) }, none, P + 61 * MINUTE, P + 60 * MINUTE],
  ])('%s', (_, note, rang, now, at) => expect(ringAt(note, rang, now)).toBe(at));

  it('none that rang over a week ago, unless its notification was tapped', () => {
    const week = 7 * 24 * 60 * MINUTE;
    expect(ringAt(once, none, P + week)).toBe(P);
    expect(ringAt(once, none, P + week + 1)).toBe(null);
    expect(ringAt(once, { at: P }, P + week + 1)).toBe(P);
  });

  it('none of an archived note that rang before it was opened, unless a notification opened it', () => {
    const away = { ...once, archived: true };
    expect(ringAt(away, none, P + 9000, P + 8000)).toBe(null);
    expect(ringAt(away, { at: P }, P + 9000, P + 8000)).toBe(P);
    expect(ringAt(away, none, P, P - 8000)).toBe(P); // it rings while the note is open
    expect(ringAt(once, none, P + 9000, P + 8000)).toBe(P);
    expect(ringAt({ ...away, reminder_repeat: DAILY }, none, P + 9000, P + 8000)).toBe(P); // (it hasn't gone on yet)
  });
});

describe('a reminder that goes on while its note is open', () => {
  const was = { reminder_at: iso(P), reminder_repeat: DAILY };
  it.each([
    ['rang', {}, P + 5000, P],
    ['rang by the clock of the server', {}, P - MINUTE, P],
    ['was moved before it rang', {}, P - 5 * MINUTE, null],
    ['repeats another way now', { reminder_repeat: DAILY.replace('DAILY', 'WEEKLY') }, P + 5000, null],
    ['was removed', { reminder_at: null, reminder_repeat: null }, P + 5000, null],
    ['is what it was', { reminder_at: iso(P) }, P + 5000, null],
  ])('%s', (_, fields, now, at) => expect(wentOnFrom(was, { ...was, reminder_at: iso(NEXT), ...fields }, now)).toBe(at));
  it('rang last by its rule, where the time was an old one', () => expect(wentOnFrom({ ...was, reminder_at: iso(P - 72 * 60 * MINUTE) }, { ...was, reminder_at: iso(NEXT) }, P + 5000)).toBe(P));
  it('one that does not repeat only changes', () => expect(wentOnFrom({ reminder_at: iso(P) }, { reminder_at: iso(NEXT) }, P + 1)).toBe(null));
});

describe('what the bar says', () => {
  const now = time('2026-12-31T14:00');
  beforeAll(() => void vi.useFakeTimers({ toFake: ['Date'], now }));
  afterAll(() => void vi.useRealTimers());
  // (How a day is written differs between versions of Node.)
  it('since when', () => {
    expect(rangText(time('2026-12-31T09:05'), now)).toMatch(/^Reminder from today, 0?9:05/);
    expect(rangText(time('2027-01-01T00:00'), now)).toMatch(/^Reminder from today/); // it rings at midnight, before the page's day moves on
    expect(rangText(time('2026-12-30T23:59'), now)).toMatch(/^Reminder from yesterday, (23|11):59/);
    expect(rangText(time('2026-12-28T09:05'), now)).toMatch(/^Reminder from Mon.*28.*9:05/);
    expect(rangText(time('2026-12-28T09:05'), now)).not.toMatch(/2026/);
    expect(rangText(time('2025-12-28T09:05'), now)).toMatch(/2025/);
  });
  it('and when it rings next', () => {
    const daily = 'FREQ=DAILY;DTSTART=20261201T120000;TZID=UTC';
    const noon = Date.parse('2026-12-31T12:00Z');
    expect(nextText({ reminder_at: iso(noon) }, noon)).toBe('');
    const waiting = nextText({ reminder_at: iso(noon), reminder_repeat: daily }, noon, noon + 1000); // it didn't go on yet
    expect(waiting).toMatch(/^Next: \w+/);
    expect(nextText({ reminder_at: iso(noon + 864e5), reminder_repeat: daily }, noon, noon + 1000)).toBe(waiting);
  });
  it('until when it is snoozed', () => {
    expect(snoozedText(time('2026-12-31T18:00'))).toMatch(/^Snoozed until (18|0?6):00/);
    expect(snoozedText(time('2027-01-01T09:00'))).toMatch(/^Snoozed until tomorrow, 0?9:00/);
    expect(snoozedText(time('2027-01-02T09:00'))).toMatch(/^Snoozed until Sat.*2.*9:00/);
  });
});
