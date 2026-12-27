import { describe, expect, it } from 'vitest';
import { reminderTime, shorten } from './format';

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
