import { speak } from 'notes-kit';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { checkWords } from '../../kit/testing.js';
import { TEXTS } from './texts.js';
import { languageName, list, noneLeft, relative, trouble } from './words.js';

it('has every text in every language, and none left over', () => expect(checkWords(import.meta.dirname, TEXTS)).toEqual([]));

describe('words', () => {
  beforeAll(() => vi.stubGlobal('document', { documentElement: {} }));
  const HOUR = 3600;
  const now = new Date(2026, 0, 10, 12).getTime() / 1000;
  const when = (...seconds) => seconds.map((s) => relative(now + s, now));
  it('join', () => {
    expect(list(['a', 0, null, 'b'])).toBe('a · b');
  });
  it('say when, in a minute at the soonest', () => {
    speak('en', TEXTS);
    expect(when(-5, 0, 60, 600, 5 * HOUR, 20 * HOUR, 72 * HOUR, 24 * 90 * HOUR)).toEqual(['in 1 minute', 'in 1 minute', 'in 1 minute', 'in 10 minutes', 'in 5 hours', 'tomorrow', 'in 3 days', 'in 3 months']);
    speak('ja', TEXTS);
    expect(when(20 * HOUR)).toEqual(['明日']);
  });
  it('name a language, also one that there is no name for', () => {
    speak('en', TEXTS);
    expect(['fr', 'zh-Hant', 'not a code'].map(languageName)).toEqual(['French', 'Traditional Chinese', 'not a code']);
  });
  it('say why there are no new cards', () => {
    expect([noneLeft(20), noneLeft(0)]).toEqual(['More new cards tomorrow', 'New cards per day: None']);
  });
  it('explain errors that have a reason', () => {
    speak('en', TEXTS);
    expect(trouble({ code: 'storage_full' }, 'no')).toContain('storage full');
    expect(trouble(new Error('x'), 'no')).toBe('no');
    expect(trouble({ code: 'rate_limited' }, 'no')).toBe('Too many requests. Wait a minute.');
  });
});
