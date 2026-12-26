import { describe, expect, it } from 'vitest';
import { fromText } from './cards.js';
import { fromFile, table } from './import.js';

const pairs = (name, text) => fromText(fromFile(name, text).text).cards.map((c) => [c.front, c.back]);

describe('files from other apps', () => {
  it('reads tables as spreadsheets write them', () => {
    expect(table('a,"b, ""c""",d\r\n"two\nlines",x\n,,\n5" nail,y', ',')).toEqual([['a', 'b, "c"', 'd'], ['two\nlines', 'x'], ['5" nail', 'y']]);
    expect(pairs('words.csv', 'perro;dog\n"gato; gata";cat\n')).toEqual([['perro', 'dog'], ['gato; gata', 'cat']]);
    expect(pairs('words.csv', 'perro,"dog, hound"\ngato,cat')).toEqual([['perro', 'dog, hound'], ['gato', 'cat']]);
    expect(pairs('a.csv', '"one\ntwo",x\nb,y')).toEqual([['one\ntwo', 'x'], ['b', 'y']]);
  });
  it('reads Anki’s text files', () => {
    const file = '#separator:tab\n#html:true\n#notetype column:1\n#deck column:2\n#tags column:5\nBasic\tDefault\t<b>猫</b><br>ねこ\tcat &amp; kitten\tanimals\nBasic\tDefault\t[sound:x.mp3]犬\t"dog"\t\nCloze\tDefault\t{{c1::Paris::city}} is in France\t\t';
    expect(pairs('deck.txt', file)).toEqual([['**猫**\nねこ', 'cat & kitten'], ['犬', 'dog'], ['{{Paris|city}} is in France', '']]);
  });
  it('reads tabs, and lines as they are', () => {
    expect(pairs('x.txt', '\ufeffun\tone\ndeux\ttwo')).toEqual([['un', 'one'], ['deux', 'two']]);
    expect(pairs('x.txt', 'un :: one\ndeux - two\n\nQ: a\nA: b')).toEqual([['un', 'one'], ['deux', 'two'], ['a', 'b']]);
    expect(fromFile('x.txt', 'hello there')).toEqual({ text: 'hello there', cards: 0, odd: 1 });
    expect(fromFile('x.txt', '')).toEqual({ text: '', cards: 0, odd: 0 });
  });
  it('takes no HTML along', () => {
    expect(pairs('x.txt', '#separator:tab\na<script>alert(1)</script>\t<a href="x">b</a> &lt;i&gt;')).toEqual([['aalert(1)', 'b <i>']]);
  });
  it('is quick with large and odd files', () => {
    const start = performance.now();
    fromFile('x.csv', Array.from({ length: 20000 }, (_, i) => `word ${i},meaning ${i}`).join('\n'));
    fromFile('x.csv', '"'.repeat(100_000));
    fromFile('x.txt', `#separator:tab\n${'<'.repeat(50_000)}\t${'&'.repeat(50_000)}`);
    expect(performance.now() - start).toBeLessThan(2500);
  });
});
