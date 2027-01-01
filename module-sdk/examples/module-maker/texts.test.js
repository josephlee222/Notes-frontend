// The translations of the maker (texts-<language>.js) and of its guide (guide/texts-<language>.js): none is missing, none is left over, and what stands in {…}, `code` and links is the same.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkWords } from 'notes-kit/testing';
import { describe, expect, it } from 'vitest';
import guideJa from './guide/texts-ja.js';
import guideHans from './guide/texts-zh-Hans.js';
import guideHant from './guide/texts-zh-Hant.js';
import { allGuideTexts } from './guide/words.js';
import { listed, LISTED, WAYS } from './texts-used.js';
import ja from './texts-ja.js';
import hans from './texts-zh-Hans.js';
import hant from './texts-zh-Hant.js';

const TEXTS = { ja, 'zh-Hans': hans, 'zh-Hant': hant };
const GUIDE = { ja: guideJa, 'zh-Hans': guideHans, 'zh-Hant': guideHant };
const pieces = (pattern) => (text) => [...text.matchAll(pattern)].map((m) => m[1] ?? m[0]).sort().join(' ');
const SAME = { '{names}': pieces(/(?<!\{)\{\w+\}(?!\})/g), '%1, %2': pieces(/%\d/g), '`code`': pieces(/`[^`]*`/g), links: pieces(/\]\(([^)\s]+)\)/g), '**bold**': (text) => String(text.split('**').length) };

/** What is different in a translation that has to be the same. */
const differing = (texts) =>
  Object.entries(texts).flatMap(([id, all]) => Object.entries(all).flatMap(([text, own]) => Object.entries(SAME).filter(([, of]) => of(text) !== of(own)).map(([what]) => `${id} has other ${what} in "${text}"`)));

describe('the translations of the maker', () => {
  it('have every text in every language, and none that nothing uses', () => {
    expect(checkWords(import.meta.dirname, TEXTS, listed())).toEqual([]);
  });
  it('keep what has to stay as it is', () => expect(differing(TEXTS)).toEqual([]));
});

describe('the translations of the guide', () => {
  it('have every text in every language, and none that nothing uses', () => {
    const all = new Set(allGuideTexts());
    const wrong = Object.entries(GUIDE).flatMap(([id, texts]) => [
      ...[...all].filter((text) => !texts[text]).map((text) => `${id} has no "${text}"`),
      ...Object.keys(texts).filter((text) => !all.has(text)).map((text) => `${id} has "${text}", which nothing uses`),
    ]);
    expect(wrong).toEqual([]);
  });
  it('keep what has to stay as it is', () => expect(differing(GUIDE)).toEqual([]));
});

describe('the list of texts', () => {
  it('has those that only stand in lists', () => {
    for (const all of Object.values(LISTED)) expect(all.filter((text) => typeof text !== 'string' || !text)).toEqual([]);
    expect(listed()).toEqual(expect.arrayContaining(['Text field', 'when %1 is pressed', 'How many things are in a list', 'A name for a value that stays', 'Habit tracker', 'icon: Local cafe']));
  });
  const files = readdirSync(import.meta.dirname, { recursive: true }).filter((f) => /\.jsx?$/.test(f) && !/\.test\.jsx?$|^(?:made|standalone|guide[/\\]data)[/\\]|(?:^|[/\\])texts\b/.test(f));
  const codes = files.map((file) => [file, readFileSync(join(import.meta.dirname, file), 'utf8').replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '')]);
  // (Whoever adds another one puts its texts into texts-used.js first, and then the way it is written here.)
  it('knows of every way in which the text is not in the call itself', () => {
    const found = codes.flatMap(([, code]) => [...code.matchAll(/(?<![\w.$'])t\((?!\s*\\?['")])([^\n]*?)(?:\)|, )/g)].map(([, what]) => what));
    expect([...new Set(found)].filter((what) => !WAYS.includes(what))).toEqual([]);
  });
  it('tn() has no quotes before its texts, or the kit takes those for a text', () => {
    expect(codes.flatMap(([file, code]) => [...code.matchAll(/(?<![\w.$'`])tn\((?!\))([^\n]*)/g)].filter(([, rest]) => !/^[^'"]+?,\s*['"]/.test(rest)).map(([all]) => `${file}: ${all.slice(0, 80)}`))).toEqual([]);
  });
});
