import { describe, expect, it } from 'vitest';
import { canSay, languageOf, sayable, say } from './speech.js';

describe('reading aloud', () => {
  it('knows a language by its letters', () => {
    expect(['がっこう · school', '학교', 'школа', 'σχολείο', 'school', '123'].map((x) => languageOf(x, null))).toEqual(['ja', 'ko', 'ru', 'el', null, null]);
    expect([languageOf('学校', 'ja'), languageOf('学校', null), languageOf('學校', null, 'zh-Hant'), languageOf('学校', null, 'ja')]).toEqual(['ja', 'zh-CN', 'zh-TW', 'ja']);
  });
  it('says the part that is in the language', () => {
    expect(sayable('がっこう · school (はい)', 'ja')).toBe('がっこう');
    expect(sayable('ええ, yes / うん', 'ja')).toBe('ええ、うん');
    expect(sayable('漢字[かんじ]を読[よ]む', 'ja')).toBe('かんじをよむ');
    expect(sayable('school', 'ja')).toBe(null);
    expect(sayable('**le chat** (m)', 'fr')).toBe('le chat');
    expect(sayable('{{Paris}} is in France', 'en')).toBe('Paris is in France');
    expect(sayable('?!', 'en')).toBe(null);
    expect(sayable('何[なに・なん]', 'ja')).toBe('なに、なん');
  });
  it('is quick with long runs of spaces', () => {
    const start = performance.now();
    for (const lang of ['fr', 'ja', 'ar']) sayable(`a${' '.repeat(200000)}(b`, lang);
    expect(performance.now() - start).toBeLessThan(300);
  });
  it('says nothing where there are no voices', () => {
    expect([canSay('ja'), canSay(null), say('x', 'en')]).toEqual([false, false, false]);
  });
});
