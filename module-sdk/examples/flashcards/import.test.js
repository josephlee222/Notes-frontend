import { describe, expect, it } from 'vitest';
import { fromText } from './cards.js';
import { decode, fromFile, table } from './import.js';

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
  it('keeps what looks like HTML in files that aren’t Anki’s', () => {
    expect(pairs('html.csv', 'List<String>,a list of strings\n<br>,line break\na<b and c>d,maths')).toEqual([['List<String>', 'a list of strings'], ['<br>', 'line break'], ['a<b and c>d', 'maths']]);
    expect(pairs('a.txt', '#separator:tab\n#html:false\n<br>\tline break')).toEqual([['<br>', 'line break']]);
  });
  it('reads older files of Anki’s, which don’t say what they are', () => {
    expect(pairs('a.txt', '<b>猫</b><br>ねこ\tcat\n<br>\tline break')).toEqual([['**猫**\nねこ', 'cat'], ['<br>', 'line break']]);
  });
  it('finds what parts the cells', () => {
    expect(pairs('v.csv', 'gato,cat; kitty\nperro,dog; hound\ncasa,"house; home"')).toEqual([['gato', 'cat; kitty'], ['perro', 'dog; hound'], ['casa', 'house; home']]);
    expect(pairs('v.csv', 'gato;cat, kitty\nperro;dog, hound')).toEqual([['gato', 'cat, kitty'], ['perro', 'dog, hound']]);
    expect(pairs('v.csv', 'gato, cat\nperro, dog')).toEqual([['gato', 'cat'], ['perro', 'dog']]);
    expect(pairs('w.md', 'ubiquitous :: found everywhere, common\n\tnested :: one, two\nlucid :: clear, easy')).toEqual([['ubiquitous', 'found everywhere, common'], ['nested', 'one, two'], ['lucid', 'clear, easy']]);
    expect(pairs('w.txt', 'ubiquitous ::\tfound everywhere\nlucid ::\tclear')).toEqual([['ubiquitous', 'found everywhere'], ['lucid', 'clear']]);
  });
  it('takes only Anki’s own first lines for its settings', () => {
    expect(pairs('c.txt', '#include :: inserts a file\n#tags :: x\nint :: a number')).toEqual([['#include', 'inserts a file'], ['#tags', 'x'], ['int', 'a number']]);
  });
  it('reads gaps in tables, and gaps in gaps', () => {
    expect(fromText(fromFile('x.csv', 'Paris is in {{France}} now,city\nb,c').text).cards[0]).toEqual({ front: 'Paris is in {{France}} now', back: 'city', both: false, gaps: true });
    expect(pairs('x.txt', '#separator:tab\n{{c1::Paris is in {{c2::France::where}}::all}}, {{c3::Europe}}\t')).toEqual([['Paris is in {{France|where}}, {{Europe}}', '']]);
  });
  it('knows how the file is written', () => {
    const utf16 = (text, big) => new Uint8Array([0xfeff, ...[...text].map((c) => c.charCodeAt(0))].flatMap((c) => (big ? [c >> 8, c & 255] : [c & 255, c >> 8])));
    expect([decode(utf16('un\tone')), decode(utf16('été', true)), decode(new TextEncoder().encode('\ufeff猫'))]).toEqual(['un\tone', 'été', '猫']);
    expect(decode(new Uint8Array([99, 97, 102, 0xe9]))).toBe('café');
    expect([decode(new Uint8Array([0x94, 0x4c]), 'ja'), decode(new Uint8Array([0xc3, 0xa8]), 'ja')]).toEqual(['猫', 'è']);
  });
  it('is quick with large and odd files', () => {
    const start = performance.now();
    fromFile('x.csv', Array.from({ length: 20000 }, (_, i) => `word ${i},meaning ${i}`).join('\n'));
    fromFile('x.csv', '"'.repeat(100_000));
    fromFile('x.csv', ',"'.repeat(100_000));
    fromFile('x.txt', '{{c1::'.repeat(40_000));
    fromFile('x.txt', `{{c1::${'{{a}}::'.repeat(30_000)}`);
    fromFile('x.txt', `#separator:tab\n${'<'.repeat(50_000)}\t${'&'.repeat(50_000)}`);
    expect(performance.now() - start).toBeLessThan(2500);
  });
});
