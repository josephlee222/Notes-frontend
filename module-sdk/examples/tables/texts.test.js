import { readdirSync, readFileSync } from 'node:fs';
import { checkWords } from 'notes-kit/testing';
import { describe, expect, it } from 'vitest';
import ja from './texts-ja.js';
import hans from './texts-zh-Hans.js';
import hant from './texts-zh-Hant.js';

describe('texts', () => {
  it('are all there in every language, with the same {names}', () => {
    expect(checkWords(import.meta.dirname, { ja, 'zh-Hans': hans, 'zh-Hant': hant })).toEqual([]);
  });
  it('stand in the code as they are, so that the check finds them', () => {
    const files = readdirSync(import.meta.dirname).filter((f) => f.endsWith('.js') && !/\.test\.js$|^texts-/.test(f));
    const code = files.map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
    expect(code.match(/(?<![\w.])t\((?!['"])/g)).toBe(null);
    expect(code.match(/(?<![\w.])tn\((?![^,]+,\s*(?:'(?:[^'\\]|\\.)*'|"[^"]*"),\s*['"])/g)).toBe(null);
  });
});
