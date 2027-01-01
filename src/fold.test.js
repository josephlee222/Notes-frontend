import { describe, expect, it } from 'vitest';
import { finder, findIn, fold, searchTerms } from './fold';

const marked = (text, query) => findIn(text, searchTerms(query)).map(([a, b]) => text.slice(a, b));

describe('fold', () => {
  it('drops accents, also ones written as a mark of their own', () => {
    for (const text of ['Café RÉSUMÉ', 'cafe\u0301 re\u0301sume\u0301']) expect(fold(text)).toBe('cafe resume');
    expect(fold('Tiếng Việt, naïve, Ångström, İzmir')).toBe('tieng viet, naive, angstrom, izmir');
  });
  it('makes full and half width the same', () => {
    expect(fold('ＡＢＣ　０３－１２３４')).toBe(fold('ABC 03-1234'));
    expect(fold('ｶﾀﾛｸﾞ ﾊﾟﾝ')).toBe(fold('カタログ パン'));
  });
  it('makes katakana and hiragana the same, and keeps the voiced marks', () => {
    expect(fold('リンゴ')).toBe('りんご');
    expect(fold('ヴァイオリン')).toBe(fold('ゔぁいおりん'));
    expect(fold('が')).not.toBe(fold('か'));
    expect(fold('か\u3099')).toBe('が');
    expect(fold('コーヒー')).toBe('こーひー');
  });
  it('keeps Korean syllables whole, and other scripts as they are', () => {
    expect(fold('한국어')).toBe('한국어');
    expect(fold('한국어'.normalize('NFD'))).toBe('한국어');
    expect(fold('हिन्दी ไทย 中文 🍎')).toBe('हिन्दी ไทย 中文 🍎');
  });
});

it('leaves out what nobody sees', () => {
  expect(fold('Wasser\u00adfall\u200b und \ufeffBach')).toBe('wasserfall und bach');
  expect(marked('der Wasser\u00adfall\u200b', 'wasserfall')).toEqual(['Wasser\u00adfall']);
});

describe('searchTerms', () => {
  it('splits words, and keeps quoted phrases together', () => {
    expect(searchTerms('  Budget　2026 ')).toEqual(['budget', '2026']);
    expect(searchTerms('"no  title" here')).toEqual(['no title', 'here']);
    expect(searchTerms('a “b c” d ＂e f＂')).toEqual(['a', 'b c', 'd', 'e f']);
  });
  it('takes a quote that is not closed yet', () => {
    expect(searchTerms('"no ti')).toEqual(['no ti']);
    expect(searchTerms('"')).toEqual([]);
    expect(searchTerms('')).toEqual([]);
  });
});

describe('finder', () => {
  it('wants every word', () => {
    expect(finder('cafe paris')('Paris: le Café')).toBe(true);
    expect(finder('cafe rome')('Paris: le Café')).toBe(false);
    expect(finder(' ')('anything')).toBe(true);
    expect(finder('a')(null)).toBe(false);
  });
});

describe('findIn', () => {
  it('marks the letters as they are written', () => {
    expect(marked('Le Café et le cafe\u0301', 'cafe')).toEqual(['Café', 'cafe\u0301']);
    expect(marked('在庫ｶﾀﾛｸﾞ：ＡＢＣ', 'カタログ abc')).toEqual(['ｶﾀﾛｸﾞ', 'ＡＢＣ']);
    expect(marked('りんごとリンゴ', 'リンゴ')).toEqual(['りんご', 'リンゴ']);
    expect(marked('한국어'.normalize('NFD'), '국')[0].normalize('NFC')).toBe('국');
    expect(marked('the ﬁrst 👍🏽 One', 'first one')).toEqual(['ﬁrst', 'One']);
  });
  it('marks half of a letter as the whole of it', () => expect(marked('㍿ㇰ', '株式')).toEqual(['㍿']));
  it('joins what overlaps and touches', () => {
    expect(marked('budget', 'bud udget')).toEqual(['budget']);
    expect(marked('a+b (c)', '+b (c)')).toEqual(['+b', '(c)']);
  });
  it('agrees with finder on every text', () => {
    const texts = ['Ａé が ガ', 'x²', 'Ⅳ章', 'İstanbul', 'ΟΔΟΣ', 'e\u0301\u0301'];
    for (const t of texts) for (const q of texts) expect(findIn(t, [fold(q)]).length > 0, `${q} in ${t}`).toBe(fold(t).includes(fold(q)));
  });
});
