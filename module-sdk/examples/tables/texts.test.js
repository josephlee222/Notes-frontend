import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('texts', () => {
  const here = new URL('./', import.meta.url);
  const code = readdirSync(here).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js') && !f.startsWith('texts-')).map((f) => readFileSync(new URL(f, here), 'utf8')).join('\n');
  const str = String.raw`'((?:[^'\\]|\\.)*)'`;
  const texts = new Set();
  for (const m of code.matchAll(new RegExp(String.raw`\bt\(${str}`, 'g'))) texts.add(m[1]);
  for (const m of code.matchAll(new RegExp(String.raw`\btn\([^,]+,\s*${str},\s*${str}`, 'g'))) texts.add(m[2]);

  it('stand in the code as they are, so that this finds them', () => {
    expect(texts.size).toBeGreaterThan(200);
    expect(code.match(/(?<![\w.])t\((?!')/g)).toBe(null);
    expect(code.match(/(?<![\w.])tn\((?![^,]+,\s*'(?:[^'\\]|\\.)*',\s*')/g)).toBe(null);
  });
  for (const id of ['ja', 'zh-Hans', 'zh-Hant']) {
    it(`are all in ${id}, with the same {names}`, async () => {
      const { default: words } = await import(`./texts-${id}.js`);
      expect(Object.keys(words).filter((k) => !texts.has(k))).toEqual([]);
      expect([...texts].filter((k) => !words[k])).toEqual([]);
      const names = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
      expect([...texts].filter((k) => names(k) !== names(words[k]))).toEqual([]);
    });
  }
});
