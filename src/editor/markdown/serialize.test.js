import { describe, expect, test, vi } from 'vitest';
import spec from 'commonmark-spec';
import { Transform } from '@tiptap/pm/transform';
import { MarkdownBridge } from './bridge';

const bridge = new MarkdownBridge();
const { schema: s } = bridge;
const mark = (name, attrs) => s.marks[name].create(attrs);
const M = { b: mark('bold'), i: mark('italic'), s: mark('strike'), c: mark('code'), a: mark('link', { href: 'https://example.com/a' }) };
// ['b', 'text'] is bold text, 'text' plain text and '\n' a line break.
const line = (parts) => parts.map((p) => (p === '\n' ? s.nodes.hardBreak.create() : typeof p === 'string' ? s.text(p) : s.text(p[1], [...p[0]].map((m) => M[m]))));
const paragraph = (...parts) => s.nodes.paragraph.create(null, line(parts));
const write = (node) => bridge.serializeBlock(node);
const read = (md) => new MarkdownBridge().load(md);

describe('marks are written without codes, however they were put on', () => {
  test.each([
    ['a space typed in bold', [['b', 'Agenda: '], 'budget'], '**Agenda:** budget'],
    ['a sign at the end of bold, and a letter', [['b', 'Note:'], 'text'], '**Note**:text'],
    ['a space before', ['see', ['b', ' this']], 'see **this**'],
    ['part of a word', ['un', ['i', 'believ'], 'able'], 'un*believ*able'],
    ['a whole word', ['an ', ['i', 'old'], ' one'], 'an _old_ one'],
    ['bold with only a space in it', ['a', ['b', ' '], 'b'], 'a b'],
    ['bold that goes on over a space', [['b', 'a'], ['b', ' '], ['b', 'b']], '**a b**'],
    ['bold and italics with a space at the end', [['bi', 'both '], 'x'], '**_both_** x'],
    ['italics in bold', [['b', 'a '], ['bi', 'b'], ['b', ' c']], '**a _b_ c**'],
    ['bold in a word of a link', [['a', 'the '], ['ab', 'docs '], 'x'], '[the **docs**](https://example.com/a) x'],
    ['struck out with a space', [['s', 'old '], 'new'], '~~old~~ new'],
    ['Japanese after a full-width sign', [['b', '重要：'], '必ず読む'], '**重要：**必ず読む'],
    ['Japanese in brackets', ['彼は', ['b', '「明日」'], 'と言った'], '彼は**「明日」**と言った'],
    ['Chinese', ['请', ['b', '注意。'], '谢谢'], '请**注意。**谢谢'],
    ['a bold link next to Japanese', ['詳細は', ['ab', '資料'], 'です'], '詳細は[**資料**](https://example.com/a)です'],
    ['bold code next to Japanese', ['設定は', ['bc', 'x = 1'], 'です'], '設定は**`x = 1`**です'],
    ['an emoji at the end', [['b', 'Party 🎉'], 'now'], '**Party** 🎉now'],
  ])('%s', (_name, parts, md) => {
    expect(write(paragraph(...parts))).toBe(md);
    expect(read(md).textContent).toBe(paragraph(...parts).textContent);
  });
});

test.each([
  ['a space at the end', ['done '], 'done'],
  ['a space at the start', [' done'], 'done'],
  ['spaces around a line break', ['a ', '\n', ' b'], 'a\nb'],
  ['a line break at the end', ['a', '\n'], 'a'],
  ['line breaks and spaces at the end', ['a', '\n', ' ', '\n'], 'a'],
  ['only line breaks', ['\n', '\n'], ''],
  ['two line breaks in between', ['a', '\n', '\n', 'b'], 'a\n\\\nb'],
])('%s is not written', (_name, parts, md) => {
  expect(write(paragraph(...parts))).toBe(md);
  const inside = (type, ...wrap) => write(s.nodes[type].create(null, wrap.reduceRight((n, w) => s.nodes[w].create(null, n), paragraph(...parts))));
  expect(inside('bulletList', 'listItem')).toBe(`- ${md.replaceAll('\n', '\n  ')}`.trim());
  expect(inside('blockquote')).toBe(`> ${md.replaceAll('\n', '\n> ')}`.trim());
});

test('an indent someone typed stays, as spaces that do not break', () => {
  const doc = paragraph('a', '\n', '    b');
  const md = write(doc);
  expect(md).toBe('a\n\u00a0\u00a0\u00a0\u00a0b');
  expect(read(md).firstChild.eq(doc)).toBe(true);
});

describe('signs only get a backslash where they would be read as something else', () => {
  test.each(['3*4 is 12', 'costs $5', 'a_b and some_file_name', 'a [x] in the middle', '[ref] and [1]', '#tag and # alone', 'a - b + c', 'from 1. to 1.5', 'x < 3 && y > 4', 'AT&T', 'C:\\Users\\me', 'C:\\Users\\', '==marked==', '~5 minutes', '^up^', 'a | b', '“*”', '50% (or so)', 'wow!'])('%s', (text) => {
    expect(write(paragraph(text))).toBe(text);
    expect(read(text).textContent).toBe(text);
  });
  test.each([
    ['*a* b', '\\*a\\* b'],
    ['# a', '\\# a'],
    ['- a', '\\- a'],
    ['1. a', '1\\. a'],
    ['> a', '\\> a'],
    ['---', '\\---'],
    ['`a`', '\\`a\\`'],
    ['[a](b)', '\\[a](b)'],
    ['<b>', '\\<b>'],
    ['&amp;', '\\&amp;'],
    ['$a$', '\\$a\\$'],
    ['\\*', '\\\\*'],
  ])('%s', (text, md) => {
    expect(write(paragraph(text))).toBe(md);
    expect(read(md).textContent).toBe(text);
  });
  test('where a line starts, too', () => {
    expect(write(paragraph('a', '\n', '- b'))).toBe('a\n\\- b');
    expect(write(paragraph('a', '\n', '==='))).toBe('a\n\\===');
  });
  test('callouts and marked text as other apps write them', () => {
    const b = new MarkdownBridge();
    const doc = b.load('> [!NOTE]\n> Take ==care==.');
    const edited = new Transform(doc).insert(doc.content.size - 2, s.text('!')).doc;
    expect(b.toMarkdown(edited)).toBe('> [!NOTE]\n> Take ==care==.!');
    expect(b.write(edited.firstChild).own).toBe('> [!NOTE]\n> Take ==care==.!');
  });
});

test('an empty checklist item', () => {
  const { taskList, taskItem } = s.nodes;
  const list = taskList.create(null, [taskItem.create({ checked: false }, paragraph('one')), taskItem.create({ checked: false }, paragraph())]);
  expect(write(list)).toBe('- [ ] one\n- [ ]');
  expect(read('- [ ] one\n- [ ]').toString()).toBe(`doc(${list})`);
});

test('an address typed in Japanese text ends where it did', () => {
  expect(write(paragraph('詳しくはhttps://example.com/a。次の文です。'))).toBe('詳しくは<https://example.com/a>。次の文です。');
});

// Lines of all kinds of text, signs and marks: what is read back is what was written, and there are no codes in it.
// Marks can get shorter (see marks.js), but never longer, and what they lose is mostly signs.
describe('anything typed is read back the same', () => {
  const pick = (random, list) => list[Math.floor(random() * list.length)];
  const WORDS = [
    ['budget', 'and', 'un', 'x', 'README', '2026', '5', 'é', 'naïve'],
    ['重要', '必ず', 'は', '明日', '会议', 'タスク', '한국'],
    [' ', ' ', '  ', '\u3000'],
    ['.', ',', ':', '!', '?', '"', "'", '(', ')', '*', '_', '~', '`', '$', '[', ']', '<', '>', '&', '#', '-', '+', '=', '|', '\\', '/', '@', '1.', '- ', '&amp;', '**', '__', '~~', '$$', '](', '[x]', '![', '<b>', '---', '3*4', 'a_b', '$5'],
    ['。', '、', '：', '「', '」', '！', '（', '）', '…', '“', '”'],
    ['😀', '✔️', '👨‍👩‍👧', '⭐'],
  ];
  const atoms = (marks) => [
    () => s.nodes.hardBreak.create(),
    () => s.nodes.wikiLink.create({ target: 'Note' }, null, marks),
    () => s.nodes.mathInline.create({ latex: 'x^2' }, null, marks),
    () => s.nodes.image.create({ src: 'https://example.com/a.png', alt: 'a' }, null, marks),
  ];
  const AROUND = {
    paragraph: (nodes) => s.nodes.paragraph.create(null, nodes),
    heading: (nodes) => s.nodes.heading.create({ level: 2 }, nodes.filter((n) => n.type.name !== 'hardBreak')),
    'list item': (nodes) => s.nodes.bulletList.create(null, s.nodes.listItem.create(null, s.nodes.paragraph.create(null, nodes))),
    'checklist item': (nodes) => s.nodes.taskList.create(null, s.nodes.taskItem.create({ checked: false }, s.nodes.paragraph.create(null, nodes))),
    quote: (nodes) => s.nodes.blockquote.create(null, s.nodes.paragraph.create(null, nodes)),
    'table cell': (nodes) => {
      const cell = (type, content) => s.nodes.tableRow.create(null, s.nodes[type].create(null, s.nodes.paragraph.create(null, content)));
      return s.nodes.table.create(null, [cell('tableHeader', s.text('a')), cell('tableCell', nodes.filter((n) => n.type.name !== 'hardBreak'))]);
    },
  };
  // Every letter and thing in a block, with its marks; spaces at the ends of lines and an indent's kind of space don't count.
  const letters = (node) => {
    const lines = [[]];
    node.descendants((n) => {
      if (n.isTextblock && lines.at(-1).length) lines.push([]);
      const marks = n.marks.filter((m) => m.type.name !== 'link').map((m) => m.type.name);
      if (n.type.name === 'hardBreak') lines.push([]);
      else if (n.isText) lines.at(-1).push(...[...n.text].map((c) => [c.replace('\u00a0', ' '), marks]));
      else if (n.isLeaf) lines.at(-1).push([n.type.name === 'wikiLink' ? `[[${n.attrs.target}]]` : `<${n.type.name}>`, marks]);
    });
    const space = ([c]) => /^[ \t]$/.test(c);
    const out = lines.flatMap((l, i) => {
      while (l.length && space(l[0])) l.shift();
      while (l.length && space(l.at(-1))) l.pop();
      return i ? [['\n', []], ...l] : l;
    });
    while (out.length && !out.at(-1)[0].trim()) out.pop();
    // (Two formulas in a row get a space in between.)
    return out.filter(([c], i) => !(c === ' ' && out[i - 1]?.[0] === '<mathInline>' && out[i + 1]?.[0] === '<mathInline>'));
  };
  test.each(Object.entries(AROUND))('in a %s', (name, around) => {
    let x = name.length * 7919;
    const random = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const wrong = [];
    for (let k = 0; k < 700; k++) {
      const parts = Array.from({ length: 1 + Math.floor(random() * 8) }, () => (random() < 0.06 ? null : pick(random, pick(random, WORDS))));
      const sets = parts.map(() => new Set());
      for (let m = Math.floor(random() * 4); m; m--) {
        const from = Math.floor(random() * parts.length);
        const to = from + 1 + Math.floor(random() * (parts.length - from));
        const which = pick(random, ['b', 'b', 'i', 'i', 's', 'c', 'a']);
        for (let i = from; i < to; i++) sets[i].add(which);
      }
      const nodes = parts.map((text, i) => {
        const marks = [...sets[i]].map((m) => M[m]);
        return text ? s.text(text, marks) : pick(random, atoms(marks.filter((m) => m !== M.c)))();
      });
      const block = around(nodes);
      const md = write(block);
      const back = read(md);
      const [a, z] = [letters(block), letters(back)];
      const same = a.length === z.length && a.every(([c], i) => c === z[i][0]) && z.every(([, marks], i) => marks.every((m) => a[i][1].includes(m)));
      if (!a.length) continue; // (an empty quote is no quote to a reader)
      if (!same || back.childCount !== 1 || back.firstChild.type !== block.type || /&#x?[\da-f]+;/i.test(md)) wrong.push({ md, was: block.toString(), back: back.toString() });
    }
    expect(wrong).toEqual([]);
  });
});

test('in a list item: what is below a list, a quote or a line of text, or in an empty item, is read back as it was', () => {
  const n = s.nodes;
  const table = n.table.create(null, n.tableRow.create(null, n.tableHeader.create(null, paragraph('c'))));
  const list = (...blocks) => n.bulletList.create(null, [n.listItem.create(null, blocks), n.listItem.create(null, paragraph('e'))]);
  for (const [block, md] of [
    [list(paragraph('a'), n.bulletList.create(null, n.listItem.create(null, paragraph('b'))), table), '- a\n  - b\n\n  | c |\n  | - |\n- e'],
    [list(paragraph('a'), n.blockquote.create(null, paragraph('b')), table), '- a\n  > b\n\n  | c |\n  | - |\n- e'],
    [list(paragraph(), table), '-\n  | c |\n  | - |\n- e'],
    [list(paragraph(), n.codeBlock.create(null, s.text('c'))), '-\n  ```\n  c\n  ```\n- e'],
    [list(paragraph('a'), n.blockquote.create(null, n.orderedList.create(null, [n.listItem.create(null, paragraph()), n.listItem.create(null, paragraph('b'))]))), '- a\n\n  > 1.\n  > 2. b\n- e'],
  ]) {
    expect(write(block)).toBe(md);
    expect(read(md).firstChild.toString()).toBe(block.toString());
  }
});

test('a list that can only be written as plain lines still lets the note be saved', () => {
  const b = new MarkdownBridge();
  const doc = b.load('<hr>\n\n- a');
  b.serializeBlock = () => {
    throw new Error('a fault');
  };
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(b.toMarkdown(new Transform(doc).insert(doc.content.size - 3, b.schema.text('!')).doc)).toBe('<hr>\n\na!');
  error.mockRestore();
});

test('the examples of the Markdown specification are written without codes', () => {
  const codes = spec.tests.filter((t) => {
    const b = new MarkdownBridge();
    const doc = b.load(t.markdown);
    return doc.content.content.some((n) => !/^(?:rawBlock|codeBlock)$/.test(n.type.name) && /&#x[\dA-F]+;/.test(b.write(n).own) && !n.textContent.includes('&#'));
  });
  expect(codes.map((t) => t.number)).toEqual([]);
});
