import { describe, expect, it } from 'vitest';
import { dateParts, reminderTime, shorten } from './format';

describe('shorten', () => {
  it('leaves a text that fits alone', () => {
    expect(shorten('', 5)).toBe('');
    expect(shorten('Trip', 5)).toBe('Trip');
    expect(shorten('Trips', 5)).toBe('Trips');
  });

  it('says with "…" that something was left out', () => {
    expect(shorten('Trip to Japan', 5)).toBe('Trip…');
    expect(shorten('会議のメモです', 5)).toBe('会議のメモ…');
  });

  it('never cuts a letter in half', () => {
    expect(shorten('🍣🍣🍣', 2)).toBe('🍣🍣…');
    expect(shorten('🍣🍣🍣', 3)).toBe('🍣🍣🍣');
  });
});

describe('reminderTime', () => {
  const now = new Date(2026, 11, 31, 14, 0);
  const text = (...at) => reminderTime(new Date(...at), now);
  it('names the days around today', () => {
    expect(text(2026, 11, 31, 9, 5)).toMatch(/^Today, 0?9:05/);
    expect(text(2027, 0, 1, 9, 5)).toMatch(/^Tomorrow, 0?9:05/);
    expect(text(2026, 11, 30, 9, 5)).toMatch(/^Yesterday, 0?9:05/);
  });
  it('says the year when it is another one', () => {
    expect(text(2026, 10, 2, 9, 5)).toMatch(/Nov.*0?9:05/);
    expect(text(2026, 10, 2, 9, 5)).not.toMatch(/2026/);
    expect(text(2025, 10, 2, 9, 5)).toMatch(/2025/);
    expect(text(2027, 0, 2, 9, 5)).toMatch(/2027/);
    expect(reminderTime(new Date('soon'), now)).toBe('');
  });
});

it('a date is cut at spaces, and in Japanese or Chinese after the year and before the weekday', () => {
  const parts = (s) => dateParts(s).filter((_, i) => i % 2 === 0);
  expect(parts('2027年1月5日(火)')).toEqual(['2027年', '1月5日', '(火)']);
  expect(parts('12月23日週三')).toEqual(['12月23日', '週三']);
  expect(parts('2025年11月22日')).toEqual(['2025年', '11月22日']);
  expect(parts('Tomorrow, 17:39')).toEqual(['Tomorrow,', '17:39']);
  expect(parts('Tomorrow, 9:05 AM')).toEqual(['Tomorrow,', '9:05 AM']);
  expect(parts('3 Jan, 9:05\u202fp.m.')).toEqual(['3', 'Jan,', '9:05\u202fp.m.']);
  expect(parts('明日 15:19')).toEqual(['明日', '15:19']);
  expect(parts('日曜日')).toEqual(['日曜日']);
});
