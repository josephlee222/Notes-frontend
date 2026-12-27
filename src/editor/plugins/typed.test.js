import { describe, expect, test } from 'vitest';
import { openNote } from '../editor.fake';

const typed = (note, text) => openNote(note).type(text);

describe('a box typed at the start of a line', () => {
  test.each([
    ['', '- [ ] milk', '- [ ] milk'],
    ['', '- [x] milk', '- [x] milk'],
    ['', '* [X] milk', '- [x] milk'],
    ['', '[] milk', '- [ ] milk'],
    ['', '[ ] milk', '- [ ] milk'],
    ['', '1. [ ] milk', '1. [ ] milk'],
    ['', '\uff3b\u3000\uff3d\u3000牛乳', '- [ ] 牛乳'],
    ['', '\uff3b\uff3d 牛乳', '- [ ] 牛乳'],
    ['', '\uff3b\uff58\uff3d\u3000牛乳', '- [x] 牛乳'],
    ['- a\n- |b', '[ ] ', '- a\n- [ ] b'],
    ['- a\n  - |b\n- c', '[x] ', '- a\n  - [x] b\n- c'],
    ['1. a\n2. |b', '[] ', '1. a\n2. [ ] b'],
    ['- [ ] a\n- [ ] |b', '[x] ', '- [ ] a\n- [x] b'],
  ])('in %j: %j', (note, text, md) => {
    expect(typed(note, text).md.trimEnd()).toBe(md);
  });
  test('under a checklist goes on with it', () => {
    const note = typed('- [ ] a\n\n|', '[] b');
    expect(note.doc.childCount).toBe(1);
    expect(note.md.trimEnd()).toBe('- [ ] a\n- [ ] b');
  });
  test('only at the start, and not in a heading or in code', () => {
    expect(typed('see|', ' [ ] x').doc.firstChild.type.name).toBe('paragraph');
    expect(typed('- [x] a|', '[ ] ').doc.toString()).toBe('doc(taskList(taskItem(paragraph("a[ ] "))))');
    expect(typed('# |', '[ ] x').doc.firstChild.type.name).toBe('heading');
    expect(typed('```\n|\n```', '[ ] x').doc.textContent).toBe('[ ] x');
    expect(typed('- a\n\n  |more', '[ ] ').doc.firstChild.type.name).toBe('bulletList');
  });
  test.each([['Mod-z'], ['Backspace']])('%s right after gives the letters back', (key) => {
    const note = typed('- a\n- |b', '[x] ').press(key);
    expect(note.doc.textContent).toBe('a[x] b');
    expect(note.caret).toBe('[x] |b');
    expect(typed('', '[] ').press(key).doc.toString()).toBe('doc(paragraph("[] "))');
  });
});

test('a note link typed after another bracket leaves that one out', () => {
  expect(typed('', '[[Plans]]').doc.toString()).toBe('doc(paragraph(wikiLink))');
  const { doc } = typed('', '[[[Plans]]]');
  expect(doc.firstChild.child(1).attrs.target).toBe('Plans');
  expect(doc.textContent.replace(/Plans/, '')).toBe('[]');
});

describe('a link typed as Markdown', () => {
  const link = (note) => {
    const out = [];
    note.doc.descendants((n) => n.marks.forEach((m) => m.type.name === 'link' && out.push(`${n.text}>${m.attrs.href}`)));
    return out;
  };
  test.each([
    ['[Notes](https://example.com/a)', 'Notes>https://example.com/a'],
    ['see [Notes](http://example.com)', 'Notes>http://example.com'],
    ['[wiki](https://example.com/a_(b))', 'wiki>https://example.com/a_(b)'],
    ['[Ana](mailto:ana@example.com)', 'Ana>mailto:ana@example.com'],
    ['[site](www.example.com)', 'site>https://www.example.com'],
    ['メモは[こちら](https://example.com)', 'こちら>https://example.com'],
  ])('%s', (text, to) => {
    const note = typed('', text);
    expect(link(note)).toEqual([to]);
    expect(link(note.type(' and'))).toEqual([to]);
  });
  test.each(['[a](javascript:alert(1))', '[a](b)', '[a](/notes)', '[ ](https://example.com)', '\\[a](https://example.com)', '[[a](https://example.com)'])('%s stays text', (text) => {
    const note = typed('', text);
    expect(link(note)).toEqual([]);
    expect(note.doc.textContent).toBe(text);
  });
  test('a picture stays a picture', () => {
    const note = typed('', '![a](https://example.com/a.png)');
    expect(link(note)).toEqual([]);
    expect(note.md).toBe('![a](https://example.com/a.png)');
  });
  test('not in code', () => {
    const text = '[a](https://example.com)';
    expect(link(typed('```\n|\n```', text))).toEqual([]);
    const note = openNote('`x|`');
    expect(link(note.type(text))).toEqual([]);
  });
  test('keeps what the name looks like', () => {
    expect(openNote('[one **two** three|').type('](https://example.com)').md).toBe('[one **two** three](https://example.com)');
  });
  test('Undo right after gives the letters back', () => {
    const note = typed('', 'a [b](https://example.com)').press('Mod-z');
    expect(link(note)).toEqual([]);
    expect(note.doc.textContent).toBe('a [b](https://example.com)');
  });
});

describe('marks typed without a space before them', () => {
  test.each([
    ['明日の**会議**です', '明日の**会議**です'],
    ['「**重要：**」次へ', '「**重要：**」次へ'],
    ['これは。**重要：**次', 'これは。**重要：**次'],
    ['税*別*です', '税*別*です'],
    ['旧~~価格~~新', '旧~~価格~~新'],
    ['오늘**회의**입니다', '오늘**회의**입니다'],
    ['see (**now**) and "*then*"', 'see (**now**) and "_then_"'],
  ])('%s', (text, md) => {
    const note = typed('', text);
    expect(note.md).toBe(md);
    expect(note.doc.textContent).toBe(text.replace(/[*~]/g, ''));
  });
  test.each(['2**3**4', '日本_語_です', '日本** a **', 'a*b*c', '価格は3*4*5'])('%s stays as it is', (text) => expect(typed('', text).doc.textContent).toBe(text));
  test('Undo right after gives the signs back', () => expect(typed('', '明日の**会議**').press('Mod-z').doc.textContent).toBe('明日の**会議**'));
  test('not in code', () => expect(typed('```\n|\n```', '日**本**').doc.textContent).toBe('日**本**'));
});
