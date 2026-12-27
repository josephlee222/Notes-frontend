import { describe, expect, it } from 'vitest';
import { addDays, addMonths, dayIn, daysOf, isLate, monthOf, monthsBefore, monthsOf, today, weekdayOf, weeksOf } from './days.js';

const at = (...parts) => new Date(...parts).getTime();

describe('days', () => {
  it('end at four in the morning', () => {
    expect(today(at(2026, 11, 27, 20))).toBe('2026-12-27');
    expect(today(at(2026, 11, 28, 3, 59))).toBe('2026-12-27');
    expect(today(at(2026, 11, 28, 4))).toBe('2026-12-28');
    expect(today(at(2027, 0, 1, 1))).toBe('2026-12-31');
    expect([isLate(at(2026, 11, 28, 2)), isLate(at(2026, 11, 28, 4)), isLate(at(2026, 11, 28, 23))]).toEqual([true, false, false]);
  });
  it('go on over the ends of months and years, and over the nights when clocks change', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    let day = '2026-01-01';
    for (let i = 0; i < 365; i++) day = addDays(day, 1);
    expect(day).toBe('2027-01-01');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(monthsOf('2026')).toHaveLength(12);
  });
  it('find the same day of another month, where it has one', () => {
    expect(monthsBefore('2026-12-27', 12)).toBe('2025-12-27');
    expect(monthsBefore('2026-03-15', 1)).toBe('2026-02-15');
    expect(monthsBefore('2026-03-31', 1)).toBe(null);
    expect(monthsBefore('2028-02-29', 12)).toBe(null);
  });
  it('make weeks from Monday to Sunday', () => {
    expect(weekdayOf('2026-12-27')).toBe(6);
    expect(weekdayOf('2026-12-28')).toBe(0);
    expect(weeksOf('2027-02')).toHaveLength(4); // 28 days from a Monday on
    expect(weeksOf('2026-08')).toHaveLength(6);
    for (const month of [...monthsOf('2026'), ...monthsOf('2028')]) {
      const weeks = weeksOf(month);
      expect(weeks.every((w) => w.length === 7)).toBe(true);
      expect(weeks.flat().filter(Boolean)).toEqual(daysOf(month));
      for (const week of weeks) week.forEach((day, i) => day && expect([monthOf(day), weekdayOf(day)]).toEqual([month, i]));
      expect(dayIn(daysOf(month)[0])).toBe(1);
    }
  });
});
