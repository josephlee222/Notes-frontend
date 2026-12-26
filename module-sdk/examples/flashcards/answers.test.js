import { describe, expect, it } from 'vitest';
import { accepted, check, choices, plainText } from './answers.js';
import { asks } from './cards.js';
import { onlyReadings, readings, romaji, sameSound, withoutReadings } from './kana.js';

const all = (typed, answer) => typed.map((t) => check(t, answer));

describe('typed answers', () => {
  it('don’t mind capitals, spaces, punctuation or full-width letters', () => {
    expect(all(['Hello', ' hello! ', 'ＨＥＬＬＯ', 'hello world'], 'hello')).toEqual(['right', 'right', 'right', 'wrong']);
    expect(check("that's right", 'that’s right.')).toBe('right');
    expect(check('', 'x')).toBe('wrong');
    expect(all(['?', '!'], '?')).toEqual(['right', 'wrong']);
  });
  it('take any part of an answer, with or without what is in brackets', () => {
    const answer = 'ええ · yes (softer than はい), yeah';
    expect(all(['ええ', 'yes', 'yeah', 'yes (softer than はい)', 'no'], answer)).toEqual(['right', 'right', 'right', 'right', 'wrong']);
    expect(all(['color', 'colour'], 'colo(u)r')).toEqual(['right', 'right']);
    expect(accepted('excuse me; sorry')).toEqual(['excuse me sorry', 'excuse me', 'sorry']);
    expect(all(['to eat', 'eat'], 'to eat')).toEqual(['right', 'right']);
    expect(all(['the cat', 'cat', 'a cat'], 'cat')).toEqual(['right', 'right', 'right']);
    expect(check('and', 'either/or')).toBe('wrong');
  });
  it('are close with an accent or a letter off', () => {
    expect(all(['ecole', 'école', 'écoel', 'balle'], 'école')).toEqual(['close', 'right', 'close', 'wrong']);
    expect(all(['cot', 'cat'], 'cat')).toEqual(['wrong', 'right']);
    expect(all(['1914', '1915', '1,914'], '1914')).toEqual(['right', 'wrong', 'wrong']);
    expect(all(['restuarant', 'restaurent', 'rostarent'], 'restaurant')).toEqual(['close', 'close', 'wrong']);
  });
  it('take Japanese in kana or Latin letters', () => {
    expect(all(['がっこう', 'ガッコウ', 'gakkou', 'gakkō', 'gakko', 'school', 'gaku'], 'がっこう · school')).toEqual(['right', 'right', 'right', 'right', 'right', 'right', 'wrong']);
    expect(all(['しんぶん', 'shinbun', 'sinbun', 'shimbun'], 'しんぶん')).toEqual(['right', 'right', 'right', 'right']);
    expect(all(['koohii', 'kōhī', 'kohi', 'kahi'], 'コーヒー')).toEqual(['right', 'right', 'right', 'wrong']);
    expect(all(['漢字', 'かんじ', 'kanji'], '漢字[かんじ]')).toEqual(['right', 'right', 'right']);
    expect(check('neko', '猫')).toBe('wrong');
  });
  it('read card text without its marks', () => {
    expect(plainText('**bold** and `code`, a [link](https://x.y) and 漢字[かんじ] {{gap|hint}}')).toBe('bold and code, a link and 漢字 gap');
    expect(plainText('snake_case_name and 2*3*4')).toBe('snake_case_name and 2*3*4');
    expect(check('bold', '**bold**')).toBe('right');
  });
  it('are quick, also for long ones', () => {
    const start = performance.now();
    for (const text of ['a'.repeat(20000), 'ab '.repeat(7000), '('.repeat(20000), '[あ'.repeat(5000), '**'.repeat(5000), '{{'.repeat(5000)]) {
      check(text, text.slice(1));
      check('x'.repeat(1000), text);
    }
    expect(performance.now() - start).toBeLessThan(1500);
  });
});

describe('Japanese', () => {
  it('has readings above words', () => {
    expect(readings('お茶[ちゃ]を飲[の]む')).toEqual(['お', { word: '茶', reading: 'ちゃ' }, 'を', { word: '飲', reading: 'の' }, 'む']);
    expect(readings('今日[きょう]は 食べ物[たべもの]')).toEqual([{ word: '今日', reading: 'きょう' }, 'は ', { word: '食べ物', reading: 'たべもの' }]);
    expect(readings('a[0] and [link](x) list[あ]')).toEqual(['a[0] and [link](x) list[あ]']);
    expect([withoutReadings('飲[の]む'), onlyReadings('飲[の]む')]).toEqual(['飲む', 'のむ']);
  });
  it('is written in Latin letters', () => {
    expect(['きょう', 'がっこう', 'まっちゃ', 'しゃしん', 'じゃあ', 'ちょっと', 'コーヒー', 'パーティー', 'ざっし', 'ほん', 'ファン'].map(romaji)).toEqual(['kyou', 'gakkou', 'matcha', 'shashin', 'jaa', 'chotto', 'koohii', 'paatii', 'zasshi', 'hon', 'fan']);
    expect(romaji('本')).toBe(null);
    expect(['tyotto', 'chotto', 'syasin', 'shashin', 'matcha', 'maccha', 'zya', 'ja'].map(sameSound)).toEqual(['chotto', 'chotto', 'shashin', 'shashin', 'matcha', 'matcha', 'ja', 'ja']);
  });
});

describe('answers to choose from', () => {
  const cards = [['a', 'one'], ['b', 'two'], ['c', 'three'], ['d', 'four'], ['e', 'five'], ['f', 'One!'], ['a', 'uno'], ['g', 'forty-two thousand and one']].map(([front, back]) => ({ front, back, both: true }));
  const list = asks(cards);
  it('have the right one once, and none that is right too', () => {
    for (let seed = 0; seed < 50; seed++) {
      const c = choices(list[0], list, seed);
      expect(c).toHaveLength(4);
      expect(c.filter((x) => x.right).map((x) => x.text)).toEqual(['one']);
      expect(c.some((x) => ['One!', 'uno', 'a'].includes(x.text))).toBe(false);
    }
  });
  it('are the same for a seed, and in another order for others', () => {
    expect(choices(list[0], list, 's')).toEqual(choices(list[0], list, 's'));
    expect(new Set(Array.from({ length: 30 }, (_, i) => choices(list[0], list, i).findIndex((x) => x.right))).size).toBe(4);
  });
  it('come from the same topic first', () => {
    const topicOf = (ask) => (['b', 'c', 'd'].includes(ask.question) || ask.question === 'a' ? 'x' : 'y');
    const texts = choices(list[0], list, 1, topicOf).map((c) => c.text).sort();
    expect(texts).toEqual(['four', 'one', 'three', 'two']);
  });
  it('make do with fewer, or none', () => {
    const two = asks(cards.slice(0, 2));
    expect(choices(two[0], two, 1)).toHaveLength(2);
    expect(choices(two[0], two.slice(0, 1), 1)).toBe(null);
  });
  it('for a gap are what is in other gaps', () => {
    const gaps = asks([{ front: '{{Paris}} is in {{France}}', gaps: true, back: '' }, { front: 'x', back: 'y' }]);
    expect(choices(gaps[0], gaps, 1).map((c) => c.text).sort()).toEqual(['France', 'Paris']);
  });
});
