import { describe, expect, it } from 'vitest';
import { groupReminders, lookAhead } from './reminders';

const now = new Date(2026, 11, 27, 14, 0);
const at = (...time) => new Date(...time).toISOString();
const note = (id, time, more) => ({ id, reminder_at: time, ...more });
const show = (groups) => groups.map((g) => `${g.key}: ${g.notes.map((n) => n.id).join(' ')}`);

describe('groupReminders', () => {
  it('puts what is still to come first, by day and time, and what has passed last, newest first', () => {
    const notes = [
      note('new year', at(2027, 0, 1, 9)),
      note('last year', at(2025, 10, 22, 9)),
      note('tomorrow late', at(2026, 11, 28, 23, 59)),
      note('this morning', at(2026, 11, 27, 9)),
      note('tonight', at(2026, 11, 27, 23, 30)),
      note('in two days', at(2026, 11, 29, 0, 0)),
      note('in an hour', at(2026, 11, 27, 15)),
      note('tomorrow', at(2026, 11, 28, 0, 0)),
    ];
    expect(show(groupReminders(notes, now))).toEqual([
      'today: in an hour tonight',
      'tomorrow: tomorrow tomorrow late',
      'later: in two days new year',
      'earlier: this morning last year',
    ]);
  });

  it('keeps one that repeats in Today until it has gone on to its next time', () => {
    const repeats = { reminder_repeat: 'FREQ=DAILY;DTSTART=20261201T130000;TZID=UTC' };
    const notes = [
      note('tonight', at(2026, 11, 27, 20)),
      note('waits', at(2026, 11, 27, 13), repeats),
      note('waits for days', at(2026, 11, 24, 13), repeats),
      note('has rung', at(2026, 11, 27, 13)),
      note('goes on', at(2026, 11, 28, 13), repeats),
    ];
    const { groups, next } = lookAhead(notes, now);
    expect(show(groups)).toEqual(['today: waits for days waits tonight', 'tomorrow: goes on', 'earlier: has rung']);
    // The page looks again when the next one is due, also while others wait.
    expect(new Date(next)).toEqual(new Date(2026, 11, 27, 20));
  });

  it('goes by time, whatever is pinned', () => {
    const notes = [note('pinned', at(2026, 11, 27, 20), { pinned: true }), note('sooner', at(2026, 11, 27, 16))];
    expect(show(groupReminders(notes, now))).toEqual(['today: sooner pinned']);
  });

  it('counts a reminder as passed from its very minute, and one without a real time too', () => {
    expect(show(groupReminders([note('now', now.toISOString()), note('broken', 'soon')], now))).toEqual(['earlier: now broken']);
    expect(groupReminders([], now)).toEqual([]);
  });
});
