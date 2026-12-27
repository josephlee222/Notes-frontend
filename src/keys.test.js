import { describe, expect, it } from 'vitest';
import { letterOf } from './keys';

describe('letterOf', () => {
  it('is the letter that the keyboard writes, whichever key it is on', () => {
    expect(letterOf({ key: 'K', code: 'KeyK' })).toBe('k');
    expect(letterOf({ key: 'a', code: 'KeyQ' })).toBe('a'); // French
  });
  it('is the Latin one on the same key where it writes another alphabet', () => {
    expect(letterOf({ key: 'л', code: 'KeyK' })).toBe('k');
    expect(letterOf({ key: 'の', code: 'KeyK' })).toBe('k');
  });
  it('leaves other keys alone', () => {
    expect(letterOf({ key: 'é', code: 'Digit2' })).toBe('é');
    expect(letterOf({ key: 'Escape', code: 'Escape' })).toBe('escape');
    expect(letterOf({})).toBe(''); // (the browser fills in a form)
  });
});
