import { speak, t } from 'notes-kit';
import { checkWords } from 'notes-kit/testing';
import { describe, expect, it, vi } from 'vitest';
import { dayName, monthLong, monthName, monthShort, weekdayName, yearName } from './days.js';
import { MOODS } from './moods.js';
import { TEXTS } from './texts.js';
import { VISITORS } from './visitors.js';

describe('the texts', () => {
  it('have a translation each in every language, and none is left over', () => {
    expect(checkWords(import.meta.dirname, TEXTS, ['Mood garden', ...MOODS.flatMap((m) => [m.name, m.day]), ...VISITORS.flatMap((v) => [v.name, v.came])])).toEqual([]);
  });
  it('write days, months and years as the language does', async () => {
    vi.stubGlobal('document', { documentElement: {} });
    vi.stubGlobal('navigator', { languages: ['zh-CN', 'en-GB', 'en'] });
    await speak('ja', TEXTS);
    expect([t('Great'), monthName('2026-12'), yearName('2026'), weekdayName(0, 'long')]).toEqual(['最高', '2026年12月', '2026年', '月曜日']);
    await speak('zh-Hans', TEXTS);
    expect(monthLong('2026-12')).toBe('12月');
    await speak('en', TEXTS);
    expect([t('Great'), monthName('2026-12'), monthShort('2026-12'), monthLong('2026-12'), yearName('2026'), dayName('2026-12-27', '2026'), weekdayName(6, 'short')]).toEqual(['Great', 'December 2026', 'Dec', 'December', '2026', 'Sunday 27 December', 'Sun']);
    expect(dayName('2025-12-27', '2026')).toContain('2025');
    vi.stubGlobal('navigator', { languages: ['en-US'] });
    await speak('en', TEXTS);
    expect(dayName('2026-12-27', '2026')).toBe('Sunday, December 27');
    vi.unstubAllGlobals();
  });
});
