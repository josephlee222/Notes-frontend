import { describe, expect, it } from 'vitest';
import { shorten } from './format';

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
