import { describe, expect, it } from 'vitest';
import { accepted, check, choices, isReading, plainText } from './answers.js';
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
    expect(all(['1914', '1915', '1,914'], '1914')).toEqual(['right', 'wrong', 'right']);
    expect(all(['strasse', 'Straße', 'strase'], 'Straße')).toEqual(['close', 'right', 'close']);
    expect(all(['coeur', 'soleil'], 'cœur')).toEqual(['close', 'wrong']);
    expect(all(['restuarant', 'restaurent', 'rostarent'], 'restaurant')).toEqual(['close', 'close', 'wrong']);
  });
  it('keep numbers whole', () => {
    expect(all(['1000', '1,000', '1 000', '1', '000'], '1,000')).toEqual(['right', 'right', 'right', 'wrong', 'wrong']);
    expect(all(['3/4', '3', '4'], '3/4')).toEqual(['right', 'wrong', 'wrong']);
    expect(all(['0,5', '0.5', '0'], '0,5')).toEqual(['right', 'right', 'wrong']);
    expect(all(['-5', '−5', '5'], '-5')).toEqual(['right', 'right', 'wrong']);
    expect(all(['√2', '2'], '√2')).toEqual(['right', 'wrong']);
    expect(all(['5kg', '5 kg', '5'], '5 kg')).toEqual(['right', 'right', 'wrong']);
  });
  it('take several meanings in any order, each of which has to be one', () => {
    expect(all(['house, home', 'home', 'home, dog', 'dog'], 'home, house')).toEqual(['right', 'right', 'wrong', 'wrong']);
    expect(all(['large / huge', 'huge; big, large'], 'large, big, huge')).toEqual(['right', 'right']);
    expect(check('كلب', 'كلب، جرو')).toBe('right');
  });
  it('don’t take a remark in brackets for the answer', () => {
    expect(all(['yes', 'yes (softer, polite)', 'polite', 'softer'], 'yes (softer, polite)')).toEqual(['right', 'right', 'wrong', 'wrong']);
    expect(all(['go', 'gone'], 'go (went, gone)')).toEqual(['right', 'wrong']);
  });
  it('don’t mind the emoji beside a word', () => {
    expect(all(['sun', 'moon'], 'sun ☀️')).toEqual(['right', 'wrong']);
    expect(all(['❤️', '❤', '☀️'], '❤️')).toEqual(['right', 'right', 'wrong']);
  });
  it('don’t take another letter for an accent', () => {
    expect(all(['でんき', 'てんき'], 'でんき')).toEqual(['right', 'wrong']);
    expect(all(['दान', 'दिन'], 'दान')).toEqual(['right', 'wrong']);
    expect(check('おじさん', 'おじいさん')).toBe('wrong');
  });
  it('take every reading, and sentences without the spaces that readings need', () => {
    expect(all(['なに', 'なん', 'nan', '何', 'なのに'], '何[なに・なん]')).toEqual(['right', 'right', 'right', 'right', 'wrong']);
    expect(all(['がっこう', 'gakkou', '学校'], '学校 (がっこう)')).toEqual(['right', 'right', 'right']);
    expect(all(['私は食べ物が好き', 'わたしはたべものがすき'], '私[わたし]は 食べ物[たべもの]が 好き[すき]')).toEqual(['right', 'right']);
    expect(all(['할수있다', '할 수 있다'], '할 수 있다')).toEqual(['right', 'right']);
  });
  it('take Japanese in kana or Latin letters', () => {
    expect(all(['がっこう', 'ガッコウ', 'gakkou', 'gakkō', 'gakko', 'school', 'gaku'], 'がっこう · school')).toEqual(['right', 'right', 'right', 'right', 'right', 'right', 'wrong']);
    expect(all(['しんぶん', 'shinbun', 'sinbun', 'shimbun'], 'しんぶん')).toEqual(['right', 'right', 'right', 'right']);
    expect(all(['koohii', 'kōhī', 'kohi', 'kahi'], 'コーヒー')).toEqual(['right', 'right', 'right', 'wrong']);
    expect(all(['漢字', 'かんじ', 'kanji'], '漢字[かんじ]')).toEqual(['right', 'right', 'right']);
    expect(check('neko', '猫')).toBe('wrong');
    expect(all(['konnichiwa', 'konnichiha'], 'こんにちは')).toEqual(['right', 'right']);
    expect([check('webu', 'ウェブ'), check('harowin', 'ハロウィン'), check('hawa', 'はは')]).toEqual(['right', 'right', 'wrong']);
  });
  it('know when only the reading was typed', () => {
    const read = (question, ...typed) => typed.map((text) => isReading(text, { question, answer: 'x' }));
    expect(read('学校[がっこう]', 'がっこう', 'gakkou', 'school', '学校')).toEqual([true, true, false, false]);
    expect(read('四[よん・し]', 'よん', 'shi', 'ご')).toEqual([true, true, false]);
    expect(read('買[か]い物[もの]する', 'かいものする', 'kaimono suru', 'かいもの')).toEqual([true, true, false]);
    expect(read('一日[ついたち] (date)', 'ついたち')).toEqual([true]);
    expect(read('これ', 'これ', 'kore')).toEqual([false, false]);
    expect(isReading('に', { question: '東京[とうきょう]{{}}行[い]く', answer: '{{に}}', want: 'に' })).toBe(false);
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
    // A whole word only when its kana are in the reading, too.
    expect(readings('消しゴム[けしごむ]と買い物[もの]')).toEqual([{ word: '消しゴム', reading: 'けしごむ' }, 'と買い', { word: '物', reading: 'もの' }]);
    expect(readings('私は学校[がっこう]です')).toEqual(['私は', { word: '学校', reading: 'がっこう' }, 'です']);
    expect(readings('𠮟[しか]る 😀[かな]')).toEqual([{ word: '𠮟', reading: 'しか' }, 'る 😀[かな]']);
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
  it('leave out what would be right too', () => {
    const near = asks([['manger', 'to eat'], ['bouffer', 'eat'], ['avaler', 'to eat, to swallow'], ['boire', 'to drink'], ['dormir', 'to sleep'], ['manger (v)', 'to dine']].map(([front, back]) => ({ front, back })));
    for (let seed = 0; seed < 20; seed++) expect(choices(near[0], near, seed).map((c) => c.text).sort()).toEqual(['to drink', 'to eat', 'to sleep']);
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
