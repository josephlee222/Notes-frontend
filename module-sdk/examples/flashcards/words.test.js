import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { TEXTS } from './texts.js';
import { amount, list, relative, setLanguage, t, tn, trouble } from './words.js';

// Every t('...') and tn(n, '...', '...') in the module's pages.
const code = readdirSync(import.meta.dirname).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js') && f !== 'texts.js').map((f) => readFileSync(`${import.meta.dirname}/${f}`, 'utf8').replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, ''));
const STRING = `'(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*"`;
const read = (s) => s.slice(1, -1).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');
const used = new Set(
  code.flatMap((text) => [
    ...[...text.matchAll(new RegExp(`\\bt\\((${STRING})`, 'g'))].map((m) => read(m[1])),
    ...[...text.matchAll(new RegExp(`\\btn\\([^'"]+?, (?:${STRING}), (${STRING})`, 'g'))].map((m) => read(m[1])),
  ]),
);
const names = (text) => [...text.matchAll(/(?<!\{)\{(\w+)\}(?!\})/g)].map((m) => m[1]).sort();

describe('the texts', () => {
  it('are found in the code', () => {
    expect(used.size).toBeGreaterThan(70);
    expect(used).toContain('{n} cards');
  });
  for (const id of Object.keys(TEXTS)) {
    it(`have a translation each in ${id}, and none left over`, () => {
      expect([...used].filter((k) => !TEXTS[id][k])).toEqual([]);
      expect(Object.keys(TEXTS[id]).filter((k) => !used.has(k))).toEqual([]);
    });
    it(`keep their values in ${id}`, () => {
      for (const [k, v] of Object.entries(TEXTS[id])) expect(names(v), k).toEqual(names(k));
    });
  }
});

describe('words', () => {
  beforeAll(() => vi.stubGlobal('document', { documentElement: {} }));
  const HOUR = 3600;
  const now = new Date(2026, 0, 10, 12).getTime() / 1000;
  it('count and join', () => {
    setLanguage('en');
    expect([tn(1, '{n} card', '{n} cards'), tn(1200, '{n} card', '{n} cards'), list(['a', 0, null, 'b'])]).toEqual(['1 card', '1,200 cards', 'a · b']);
    expect(t('Study {title}', { title: 'x {n}' })).toBe('Study x {n}');
  });
  it('say when', () => {
    setLanguage('en');
    expect([60, 600, 5 * HOUR, 20 * HOUR, 72 * HOUR, 24 * 90 * HOUR].map((s) => relative(now + s, now))).toEqual(['in 1 minute', 'in 10 minutes', 'in 5 hours', 'tomorrow', 'in 3 days', 'in 3 months']);
    expect([amount(10, 'minute'), amount(1.5, 'year')]).toEqual(['10 min', '1.5 yrs']);
  });
  it('speak the app’s language, or English', () => {
    setLanguage('ja');
    expect([tn(1, '{n} card', '{n} cards'), relative(now + 20 * HOUR, now)]).toEqual(['1枚', '明日']);
    setLanguage('de');
    expect(t('Study')).toBe('Study');
  });
  it('explain errors that have a reason', () => {
    expect(trouble({ code: 'storage_full' }, 'no')).toContain('no room');
    expect(trouble(new Error('x'), 'no')).toBe('no');
  });
});
