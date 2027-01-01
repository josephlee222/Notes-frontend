import { describe, expect, it } from 'vitest';
import { around, firstFrom, matchesIn, moved, piece, placesIn, wanted, whole } from './words';

const found = (text, typed) => placesIn(piece(text), wanted(typed)).map(([from, to]) => text.slice(from, to));

describe('placesIn', () => {
  it('finds words in any case, with or without accents, and as they are written', () => {
    expect(found('The Café near a cafe, CAFÉS', 'cafe')).toEqual(['Café', 'cafe', 'CAFÉ']);
    expect(found('no wa\u030ater, WÅTER', 'water')).toEqual(['wa\u030ater', 'WÅTER']);
    expect(found('an oﬃce', 'office')).toEqual(['oﬃce']);
    expect(found('the ﬁne cafe\u0301 there', 'cafe')).toEqual(['cafe\u0301']); // (folded it is as long as before)
  });
  it('takes the letters of other widths and both kana for the same', () => {
    expect(found('ﾘﾝｺﾞとりんごとリンゴ', 'リンゴ')).toEqual(['ﾘﾝｺﾞ', 'りんご', 'リンゴ']);
    expect(found('fix the ｗａｔｅｒ tap', 'water')).toEqual(['ｗａｔｅｒ']);
    expect(found('番茄和番茄', '番茄')).toEqual(['番茄', '番茄']);
  });
  it('counts matches that touch one by one, and none twice', () => {
    expect(found('hahaha', 'ha')).toHaveLength(3);
    expect(found('aaaa', 'aa')).toHaveLength(2);
  });
  it('takes curly quotes for straight ones, and ignores spaces around the words but not in them', () => {
    expect(found('It’s “here”', "it's ")).toEqual(['It’s']);
    expect(found('It’s “here”', '"here"')).toEqual(['“here”']);
    expect(found('a b ab', 'a b')).toEqual(['a b']);
  });
  it('finds what looks like a pattern as it is', () => expect(found('f(x) = x.* [1]', '.* [')).toEqual(['.* [']));
});

describe('matchesIn', () => {
  const pieces = [piece('one water', { n: 1 }), piece(''), piece('Water and water', { n: 3 })];
  it('says where in the whole text each match is', () => {
    const all = matchesIn(pieces, 'water');
    expect(all.map((m) => [m.piece.n, m.from, m.to])).toEqual([[1, 4, 9], [3, 0, 5], [3, 10, 15]]);
    expect(all.map(({ at }) => whole(pieces).slice(at, at + 5))).toEqual(['water', 'Water', 'water']);
  });
  it('finds nothing across pieces, and nothing for no words', () => {
    expect(matchesIn([piece('wa'), piece('ter')], 'water')).toEqual([]);
    expect(matchesIn(pieces, wanted('  '))).toEqual([]);
  });
});

it('moved: a place goes along with what is typed before it, not with what is typed behind', () => {
  expect(moved('one two', 'someone two', 4)).toBe(8);
  expect(moved('one two', 'one two three', 4)).toBe(4);
  expect(moved('one two', 'two', 4)).toBe(0);
});
it('moved: with its line, when the text was changed before and behind it', () => {
  expect(moved('a\nthe can\nb', 'new\na\nthe can\nb\nnew', 6)).toBe(10);
  expect(moved('can\na\ncan\nb', 'new\ncan\na\ncan\nb\nnew', 6)).toBe(10);
  expect(moved('a\nthe can\nb', 'new\na\nthe tin\nb\nnew', 6)).toBe(14); // (its line is gone: about there)
});

it('firstFrom: the first that is not before a place, and the first of all behind the last', () => {
  const from = (place) => firstFrom([1, 4, 9], (n) => n < place);
  expect([0, 1, 2, 9, 10].map(from)).toEqual([0, 0, 1, 2, 0]);
});

it('around: whole words on both sides', () => {
  const text = 'Paragraph 2: the river runs past the old mill, and nobody at the café remembers when the wheel last turned.';
  const [match] = matchesIn([piece(text)], 'mill');
  expect(around(match)).toBe('2: the river runs past the old mill, and nobody at the café remembers when');
  expect(around(matchesIn([piece('old mill')], 'mill')[0])).toBe('old mill');
});
