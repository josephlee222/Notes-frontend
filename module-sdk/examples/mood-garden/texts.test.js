import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { MOODS } from './moods.js';
import { TEXTS } from './texts.js';
import { VISITORS } from './visitors.js';
import { dayName, monthName, setLanguage, t, tn, trouble, weekdayName, yearName } from './words.js';

// Every t('...') and tn(n, '...', '...') in the module's pages, and the names that moods and visitors have.
const code = readdirSync(import.meta.dirname).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js') && f !== 'texts.js').map((f) => readFileSync(`${import.meta.dirname}/${f}`, 'utf8').replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, ''));
const STRING = `'(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*"`;
const used = new Set([
  ...code.flatMap((text) => [...[...text.matchAll(new RegExp(`\\bt\\((${STRING})`, 'g'))], ...[...text.matchAll(new RegExp(`\\btn\\([^'"]+?, (?:${STRING}), (${STRING})`, 'g'))]].map((m) => m[1].slice(1, -1))),
  ...MOODS.flatMap((m) => [m.name, m.day]),
  ...VISITORS.flatMap((v) => [v.name, v.came]),
]);
const names = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('the texts', () => {
  it('are found in the code', () => {
    expect(used.size).toBeGreaterThan(50);
    expect(used).toContain('{n} days planted');
  });
  for (const id of Object.keys(TEXTS)) {
    it(`have a translation each in ${id}, with the same {names} and none left over`, () => {
      expect([...used].filter((k) => !TEXTS[id][k])).toEqual([]);
      expect(Object.keys(TEXTS[id]).filter((k) => !used.has(k))).toEqual([]);
      for (const [k, v] of Object.entries(TEXTS[id])) expect(names(v), k).toEqual(names(k));
    });
  }
  it('speak the app’s language, or English', () => {
    vi.stubGlobal('document', { documentElement: {} });
    vi.stubGlobal('navigator', { languages: ['zh-CN', 'en-GB', 'en'] });
    setLanguage('ja');
    expect([t('Great'), tn(1, '{n} day', '{n} days'), monthName('2026-12'), yearName('2026'), weekdayName(0, 'long')]).toEqual(['最高', '1日分', '2026年12月', '2026年', '月曜日']);
    setLanguage('de');
    expect([t('Great'), tn(1, '{n} day', '{n} days'), tn(1200, '{n} day', '{n} days'), monthName('2026-12'), dayName('2026-12-27', '2026'), weekdayName(6, 'short')]).toEqual(['Great', '1 day', '1,200 days', 'December 2026', 'Sunday 27 December', 'Sun']);
    expect(dayName('2025-12-27', '2026')).toContain('2025');
    vi.stubGlobal('navigator', { languages: ['en-US'] });
    expect(dayName('2026-12-27', '2026')).toBe('Sunday, December 27');
    expect(trouble({ code: 'storage_full' }, 'no')).toContain('no room');
    expect(trouble(new Error('x'), 'no')).toBe('no');
  });
});
