import { describe, test, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import spec from 'commonmark-spec';
import { Fragment, Slice } from '@tiptap/pm/model';
import { ReplaceStep, Transform } from '@tiptap/pm/transform';
import { MarkdownBridge } from './bridge';
import { blockProblems, normal } from './check';

const DIR = join(import.meta.dirname, 'fixtures');
const fixtures = readdirSync(DIR)
  .filter((f) => f.endsWith('.md'))
  .map((f) => [f, readFileSync(join(DIR, f), 'utf8')]);

// Notes like the ones the perf seed makes (checklists, code, tables, nested lists, quotes, maths).
function seedNotes() {
  let x = 1;
  const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const words = 'alpha beta gamma delta meeting project groceries idea plan travel budget code review design sprint garden recipe book film music workout'.split(' ');
  const para = (n) => {
    const w = Array.from({ length: n }, () => words[Math.floor(rnd() * words.length)]).join(' ');
    return w[0].toUpperCase() + w.slice(1) + '.';
  };
  const out = [];
  for (let i = 0; i < 60; i++) {
    const k = i % 6;
    let c;
    if (k === 0) c = Array.from({ length: 3 + (i % 9) }, () => `- [${rnd() < 0.3 ? 'x' : ' '}] ${para(4)}${rnd() < 0.3 ? ` 📅 2026-12-${String(1 + (i % 28)).padStart(2, '0')}` : ''}`).join('\n');
    else if (k === 1) c = `## ${para(3)}\n\n${para(40)}\n\n\`\`\`python\ndef f(x):\n    return x*${i}\n\`\`\`\n\n${para(30)}`;
    else if (k === 2) c = Array.from({ length: 2 + (i % 6) }, () => para(20 + (i % 60))).join('\n\n');
    else if (k === 3) c = `| a | b | c |\n|---|---|---|\n${Array.from({ length: 6 }, () => `| ${para(2)} | ${i} | ${para(2)} |`).join('\n')}\n\n**${para(5)}** _${para(4)}_ [[Note ${i - 1}]]`;
    else if (k === 4) c = `# ${para(3)}\n\n- ${para(6)}\n- ${para(6)}\n  - ${para(4)}\n\n> ${para(15)}\n\n$$E=mc^2$$\n\n${para(25)}`;
    else c = para(5 + (i % 25));
    out.push([`seed-${i}`, c]);
  }
  return out;
}

const corpus = [...fixtures, ...seedNotes()];
const bridge = new MarkdownBridge();

describe('untouched notes come back byte for byte', () => {
  test.each(corpus)('%s', (_name, md) => {
    const doc = bridge.load(md);
    expect(bridge.toMarkdown(doc)).toBe(md);
  });
  test('one that starts with the mark some Windows programs put there', () => {
    const md = '\ufeff---\ntitle: a\n---\n\n- one\n- two\n\nLast';
    const b = new MarkdownBridge();
    const doc = b.load(md);
    expect(doc.content.content.map((n) => n.type.name)).toEqual(['rawBlock', 'bulletList', 'paragraph']);
    expect(b.toMarkdown(doc)).toBe(md);
    expect(b.toMarkdown(doc.replace(doc.content.size - 1, doc.content.size - 1, new Slice(Fragment.from(b.schema.text('!')), 0, 0)))).toBe(`${md}!`);
  });
  test('one with other line ends in it (\\r), as broken copies have', () => {
    for (const md of ['Intro\r\r\n\r\r\n- one\r\r\n- two', 'a\r- b\r\nlazy\r- c', '- a\rlazy\n- b\r\nc']) {
      const b = new MarkdownBridge();
      const doc = b.load(md);
      expect(b.toMarkdown(doc)).toBe(md);
      const { pos } = textPositions(doc)[0];
      const typed = b.toMarkdown(doc.replace(pos, pos, new Slice(Fragment.from(b.schema.text('!')), 0, 0)));
      expect(typed.replace('!', '').replace(/[\r\n]+/g, ' ').trim()).toBe(md.replace(/[\r\n]+/g, ' ').trim());
    }
  });
  test('CommonMark spec examples', () => {
    const bad = spec.tests.filter((t) => {
      const b = new MarkdownBridge();
      return b.toMarkdown(b.load(t.markdown)) !== t.markdown;
    });
    expect(bad.map((t) => t.number)).toEqual([]);
  });
});

describe('edited blocks read back the same', () => {
  test.each(corpus)('%s', (_name, md) => {
    expect(blockProblems(md)).toEqual([]);
  });
});

describe('italics are written so that they read back as italics', () => {
  test.each([
    ['between spaces', ['so ', 'it', ' is'], 'so _it_ is'],
    ['in Japanese, which has none', ['これは', '強調', 'です'], 'これは*強調*です'],
    ['in Chinese', ['这是', '重点', '内容'], '这是*重点*内容'],
  ])('%s', (_name, [before, text, after], md) => {
    const b = new MarkdownBridge();
    const s = b.schema;
    const para = s.nodes.paragraph.create(null, [s.text(before), s.text(text, [s.marks.italic.create()]), s.text(after)]);
    expect(b.serializeBlock(para)).toBe(md);
    expect(new MarkdownBridge().load(md).child(0).eq(para)).toBe(true);
  });
});

describe('line breaks typed in the editor', () => {
  test.each([
    ['one', ['a', 'br', 'b']],
    ['two in a row', ['a', 'br', 'br', 'b']],
    ['three in a row', ['a', 'br', 'br', 'br', 'b']],
  ])('%s', (_name, parts) => {
    const b = new MarkdownBridge();
    const s = b.schema;
    const para = s.nodes.paragraph.create(null, parts.map((p) => (p === 'br' ? s.nodes.hardBreak.create() : s.text(p))));
    const md = b.serializeBlock(para);
    expect(new MarkdownBridge().load(md).child(0).eq(para)).toBe(true);
  });
});

describe('what is written under code or maths without an end', () => {
  test.each([
    ['```js\nlet a;', '```js\nlet a;\n```'],
    ['~~~\n\n~', '```\n\n~\n```'],
    ['$$\nx^2', '$$\nx^2\n$$'],
  ])('%j gets one, and only then', (open, closed) => {
    const b = new MarkdownBridge();
    const md = `One\n\n${open}`;
    const doc = b.load(md);
    expect(b.toMarkdown(doc.replace(4, 4, new Slice(Fragment.from(b.schema.text('!')), 0, 0)))).toBe(`One!\n\n${open}`);
    const more = doc.copy(doc.content.addToEnd(b.schema.nodes.paragraph.create(null, b.schema.text('below'))));
    expect(b.toMarkdown(more)).toBe(`One\n\n${closed}\n\nbelow`);
    expect(new MarkdownBridge().load(b.md).eq(more)).toBe(true);
    expect(b.toMarkdown(doc)).toBe(md);
  });
});

describe('CommonMark spec examples, every block written out again', () => {
  test('all read back the same', () => {
    const bad = spec.tests.filter((t) => blockProblems(t.markdown).length).map((t) => t.number);
    expect(bad).toEqual([]);
  });
});

// Random typing: insert text full of Markdown characters and add marks at random places, then check
// that only the touched blocks changed and the result reads back as the same document.
const CHARS = ['a', 'b', ' ', '*', '_', '`', '#', '-', '+', '1.', '[', ']', '(', ')', '!', '|', '$', '\\', '<', '>', '~', '&', ':', 'x', '\n'];
const STEPS = Number(process.env.FUZZ_STEPS || 15);
function rng(seed) {
  let x = seed;
  return () => ((x = (x * 16807) % 2147483647) / 2147483647);
}
function textPositions(doc) {
  const out = [];
  doc.descendants((n, pos) => {
    if (n.isTextblock) for (let i = 0; i <= n.content.size; i++) out.push({ pos: pos + 1 + i, code: n.type.name === 'codeBlock' });
    return true;
  });
  return out;
}

describe('random edits keep the document', () => {
  const sources = corpus.filter(([, md]) => md.length > 20).slice(0, 30);
  test.each(sources)('%s', (_name, md) => {
    const random = rng(md.length * 7919 + 1);
    const b = new MarkdownBridge();
    let doc = b.load(md);
    const s = b.schema;
    for (let step = 0; step < STEPS; step++) {
      const spots = textPositions(doc);
      if (!spots.length) break;
      const spot = spots[Math.floor(random() * spots.length)];
      let text = '';
      const len = 1 + Math.floor(random() * 6);
      for (let i = 0; i < len; i++) text += CHARS[Math.floor(random() * CHARS.length)];
      const $p = doc.resolve(spot.pos);
      if (spot.code) {
        doc = doc.replace(spot.pos, spot.pos, new Slice(Fragment.from(s.text(text)), 0, 0));
      } else {
        const nodes = text.split('\n').flatMap((t, i) => [...(i ? [s.nodes.hardBreak.create()] : []), ...(t ? [s.text(t, $p.marks())] : [])]);
        doc = doc.replace(spot.pos, spot.pos, new Slice(Fragment.from(nodes), 0, 0));
        if (random() < 0.4) {
          const mark = [s.marks.bold, s.marks.italic, s.marks.strike, s.marks.code][Math.floor(random() * 4)].create();
          const end = Math.min(spot.pos + text.length, doc.resolve(spot.pos).end());
          if (end > spot.pos) {
            const tr = new Transform(doc).addMark(spot.pos, end, mark);
            doc = tr.doc;
          }
        }
      }
      const out = b.toMarkdown(doc);
      const back = new MarkdownBridge().load(out);
      const kids = (d) => d.content.content.filter((n) => !(n.type.name === 'paragraph' && !n.content.size));
      const a = kids(doc).map(normal);
      const z = kids(back).map(normal);
      const bad = a.findIndex((n, i) => JSON.stringify(n) !== JSON.stringify(z[i]));
      const off = b.blockOffsets().filter((o) => o.end > o.start)[Math.max(bad - 1, 0)];
      expect(z, bad < 0 ? '' : `block ${bad}: ${JSON.stringify(out.slice(off?.start, (off?.end ?? 0) + 400))}`).toEqual(a);
    }
  });
});

describe('editor positions map to Markdown offsets', () => {
  const md = '# Title\n\nSome **bold** text [[Other|alias]] end\n\n- [ ] task 📅 2026-12-20 x\n';
  const b = new MarkdownBridge();
  const doc = b.load(md);
  // The position right before each of these words should map to where the word starts in the Markdown.
  test.each(['Title', 'Some', 'bold', 'text', 'end', 'task', ' x'])('%s', (word) => {
    let pos = -1;
    doc.descendants((n, p) => {
      if (pos < 0 && n.isText && n.text.includes(word)) pos = p + n.text.indexOf(word);
      return pos < 0;
    });
    const off = b.posToOffset(doc, pos);
    expect(md.slice(off, off + word.length)).toBe(word);
    expect(b.offsetToPos(doc, off)).toBe(pos);
  });
});

describe('the caret is found again', () => {
  const texts = (doc) => {
    const out = [];
    doc.descendants((n, p) => void (n.isTextblock && out.push([p + 1, n.textContent])));
    return out;
  };
  // A space at the start or end of a paragraph is written as &#x20;.
  test('next to a space at the start or end of a paragraph', () => {
    const md = '&#x20;one x two&#x20;\n\nend';
    const b = new MarkdownBridge();
    const doc = b.load(md);
    const [[at, text]] = texts(doc);
    expect(text).toBe(' one x two ');
    for (let i = 0; i <= text.length; i++) expect(b.offsetToPos(doc, b.posToOffset(doc, at + i))).toBe(at + i);
    expect(b.posToOffset(doc, at + 1)).toBe(md.indexOf('one'));
    expect(b.posToOffset(doc, at + text.length)).toBe(md.indexOf('\n'));
  });
  // Most spaces at the ends of a line aren't written, or as spaces that don't break.
  test.each([
    ['a space at the end of an item', (s, p) => s.nodes.bulletList.create(null, ['one ', 'two'].map((t) => s.nodes.listItem.create(null, p(t))))],
    ['spaces at both ends of a line', (s, p) => p(' one two  ')],
    ['an indent', (s, p) => p('one ', '\n', '    two')],
    ['a line break at the end of an item', (s, p) => s.nodes.bulletList.create(null, [p('one', '\n'), p('two')].map((x) => s.nodes.listItem.create(null, x)))],
    ['a space at the end of a cell', (s, p) => s.nodes.table.create(null, [s.nodes.tableRow.create(null, ['a ', 'b '].map((t) => s.nodes.tableHeader.create(null, p(t))))])],
  ])('next to %s', (_name, make) => {
    const b = new MarkdownBridge();
    const { schema } = b;
    b.load('');
    const p = (...parts) => schema.nodes.paragraph.create(null, parts.map((t) => (t === '\n' ? schema.nodes.hardBreak.create() : schema.text(t))));
    const doc = schema.nodes.doc.create(null, [make(schema, p), p('end')]);
    const md = b.toMarkdown(doc);
    expect(md).not.toContain('&#');
    for (const [at, text] of texts(doc)) {
      for (const word of text.match(/[a-z]+/g)) {
        const pos = at + doc.resolve(at).parent.textBetween(0, doc.resolve(at).parent.content.size, undefined, ' ').indexOf(word);
        expect(b.posToOffset(doc, pos)).toBe(md.indexOf(word));
        expect(b.offsetToPos(doc, md.indexOf(word))).toBe(pos);
      }
      // The end of a line with spaces is the end of its words.
      const end = b.posToOffset(doc, at + doc.resolve(at).parent.content.size);
      expect(md.slice(0, end).trimEnd().endsWith(text.match(/[a-z]+/g).at(-1))).toBe(true);
    }
  });
  test('in an empty list item', () => {
    const md = '- one\n-\n- two';
    const b = new MarkdownBridge();
    const doc = b.load(md);
    const [, [empty, text]] = texts(doc);
    expect(text).toBe('');
    expect(b.posToOffset(doc, empty)).toBe('- one\n-'.length);
    expect(b.offsetToPos(doc, '- one\n-'.length)).toBe(empty);
  });
});

describe('position map goes there and back', () => {
  test.each(corpus)('%s', (_name, md) => {
    const b = new MarkdownBridge();
    const doc = b.load(md);
    let total = 0;
    let wrong = 0;
    doc.descendants((n, p) => {
      if (!n.isText) return true;
      for (let i = 0; i < n.text.length; i++) {
        total++;
        const off = b.posToOffset(doc, p + i);
        if (b.offsetToPos(doc, off) !== p + i || md[off] !== n.text[i]) wrong++;
      }
      return false;
    });
    // Escapes and entities can shift a character or two; nearly all must be exact.
    expect(wrong / Math.max(total, 1)).toBeLessThan(0.01);
  });
});

describe('an edit in a block leaves the rest of it as it was written', () => {
  // Someone else may be typing there right now, in the Markdown field: the space they are at stays.
  test.each([
    ['a space at the end of an item', '- a\n- b ', '- ax\n- b '],
    ['another kind of list', '* a\n* b', '* ax\n* b'],
    ['a line that goes on without an indent', '- a\n- b\nc \n- d', '- ax\n- b\nc \n- d'],
    ['a space at the end of a line', 'a\nb ', 'ax\nb '],
  ])('%s', (_name, md, want) => {
    const b = new MarkdownBridge();
    const doc = b.load(md);
    let at = 0;
    doc.descendants((n, p) => void (n.isText && !at && (at = p + 1)));
    const { doc: next } = new Transform(doc).insert(at, b.schema.text('x'));
    expect(b.toMarkdown(next)).toBe(want);
    expect(new MarkdownBridge().load(want).eq(next)).toBe(true);
  });
  test('except the codes this editor wrote before', () => {
    const b = new MarkdownBridge();
    const doc = b.load('* **a:&#x20;**&#x62;c&#x20;\n* 彼&#x306F;**「明日」**&#x3068;言った');
    expect(b.toMarkdown(new Transform(doc).insert(3, b.schema.text('x')).doc)).toBe('* x**a:** bc\n* 彼は**「明日」**と言った');
  });
  // The app from before December 2026 writes the space someone has just typed at the end of a line as a code.
  test('and with someone else typing there in an app from before, both keep the space they have just typed', () => {
    const b = new MarkdownBridge();
    const at = (doc, words) => {
      let end;
      doc.descendants((n, p) => void (n.isText && n.text.startsWith(words) && (end = p + n.nodeSize)));
      return end;
    };
    const type = (doc, words, more) => new Transform(doc).insert(at(doc, words), b.schema.text(more)).doc;
    let doc = type(b.load('- one\n- two'), 'one', ' ');
    expect(b.toMarkdown(doc)).toBe('- one\n- two');
    const theirs = (md) => {
      const tr = new Transform(doc);
      for (const c of b.splice(doc, md, [at(doc, 'one')]) || []) tr.step(new ReplaceStep(c.from, c.to, c.slice));
      b.adopt((doc = tr.doc));
    };
    theirs('- one\n- two&#x20;');
    expect(doc.textBetween(0, doc.content.size, '|')).toBe('one |two ');
    for (const [key, md] of [
      ['m', '- one m\n- two&#x20;'],
      [' ', '- one m\n- two&#x20;'],
      ['n', '- one m n\n- two&#x20;'],
    ])
      expect(b.toMarkdown((doc = type(doc, 'one', key)))).toBe(md);
    theirs('- one m n\n- two 2');
    expect(b.toMarkdown(type(doc, 'one', 'o'))).toBe('- one m no\n- two 2');
  });
});

describe('blank lines', () => {
  const empty = (doc) => doc.content.content.map((n) => (n.content.size ? n.textContent : '')).join('|');
  test.each([
    ['one\n\ntwo', 'one|two'],
    ['one\n\n\n\ntwo', 'one|||two'],
    ['# one\ntwo\n\n\nthree', 'one|two||three'],
    ['one\r\n\r\n\r\ntwo', 'one||two'],
    ['\n\none\n\n\n', 'one'],
  ])('more than one are empty paragraphs: %j', (md, want) => {
    const b = new MarkdownBridge();
    const doc = b.load(md);
    expect(empty(doc)).toBe(want);
    expect(b.toMarkdown(doc)).toBe(md);
    // An edit in one block leaves them as they are.
    const at = doc.content.size - 1;
    expect(b.toMarkdown(new Transform(doc).insert(at, b.schema.text('!')).doc)).toBe(md.replace(/(\w)(\s*)$/, '$1!$2'));
  });
  test('as many as someone makes are there again', () => {
    for (let n = 0; n < 5; n++) {
      const b = new MarkdownBridge();
      const doc = b.load('one\n\ntwo');
      const blanks = Array.from({ length: n }, () => b.schema.nodes.paragraph.create());
      const open = new Transform(doc).insert(doc.firstChild.nodeSize, blanks).doc;
      const md = b.toMarkdown(open);
      expect(md).toBe(`one\n\n${'\n'.repeat(n)}two`);
      expect(new MarkdownBridge().load(md).eq(open)).toBe(true);
    }
  });
  test('two lists with only a blank line in between stay two', () => {
    for (const [md, want] of [
      ['- a\n\ntext\n\n- b', '- a\n\n\n* b'],
      ['1. a\n\ntext\n\n1. b\n2. c', '1. a\n\n\n1) b\n2) c'],
    ]) {
      const b = new MarkdownBridge();
      const doc = b.load(md);
      const at = doc.firstChild.nodeSize;
      const open = new Transform(doc).delete(at + 1, at + 5).doc;
      expect(b.toMarkdown(open)).toBe(want);
      expect(new MarkdownBridge().load(want).content.content.map((n) => n.type.name)).toEqual(open.content.content.map((n) => n.type.name));
    }
  });
});

describe('undo gives back the original text', () => {
  test.each(corpus.filter(([, md]) => md.length > 40))('%s', (_name, md) => {
    const b = new MarkdownBridge();
    const doc = b.load(md);
    // Rebuild every block as a new object (as undo does) after an edit.
    const s = b.schema;
    const edited = doc.copy(doc.content.replaceChild(0, s.nodes.paragraph.create(null, s.text('changed'))));
    expect(b.toMarkdown(edited)).not.toBe(md);
    const rebuilt = s.nodeFromJSON(doc.toJSON());
    expect(b.toMarkdown(rebuilt)).toBe(md);
  });
});

describe('outside edits replace only what changed', () => {
  // As the editor does it; `at` follows a caret through the change.
  const apply = (b, doc, md, carets) => {
    const tr = new Transform(doc);
    for (const c of b.splice(doc, md, carets) || []) tr.step(new ReplaceStep(c.from, c.to, c.slice));
    b.adopt(tr.doc);
    return Object.assign(tr.doc, { at: (pos) => tr.mapping.map(pos, -1) });
  };
  const fresh = (md) => new MarkdownBridge().load(md);
  test.each(corpus.slice(0, 30))('%s', (_name, md) => {
    const b = new MarkdownBridge();
    const doc = b.load(md);
    // Someone else adds a paragraph at the end.
    const next = `${md}\n\nAdded by someone else.`;
    const after = apply(b, doc, next);
    expect(b.toMarkdown(after)).toBe(next);
    // Blocks in the middle are the same objects as before.
    if (doc.childCount > 3) expect(after.child(1)).toBe(doc.child(1));
    // And the document reads the same as a fresh load.
    expect(after.eq(fresh(next))).toBe(true);
  });
  // [what goes out, what comes in]
  const small = (was, next) => {
    const b = new MarkdownBridge();
    const doc = b.load(was);
    return (b.splice(doc, next) || []).map((c) => [doc.textBetween(c.from, c.to, '|'), c.slice.content.textBetween(0, c.slice.content.size, '|')]);
  };
  test('only the list item or table cell someone else types in changes', () => {
    expect(small('- one\n- two\n- three\n\nEnd', '- one\n- two\n- threes\n\nEnd')).toEqual([['', 's']]);
    expect(small('| a | b |\n| - | - |\n| 1 | 2 |', '| a | b |\n| - | - |\n| 1 | 23 |')).toEqual([['', '3']]);
    expect(small('- boook', '- book')).toEqual([['o', '']]);
    expect(small('- 😀😀', '- 😀😀😀')).toEqual([['', '😀']]);
  });
  test.each([
    ['One\n\nTwo\n\nThree', 'One\n\nThree'],
    ['- one\n- three', '- one\n- two\n  - deep\n- three'],
    ['- one\n- two', '1. one\n2. two'],
    ['Text', '> Text\n\n```\ncode\n```'],
    ['```kanban\nTo do\n- a\nDone\n```', '```kanban\nTo do\nDone\n- a\n```'],
  ])('whole blocks: %j to %j', (was, next) => {
    const b = new MarkdownBridge();
    expect(apply(b, b.load(was), next).eq(fresh(next))).toBe(true);
  });
  test.each(['Back again', '# Back\n\nagain', '- one\n- two', '| a |\n| - |\n| 1 |', '---'])('into an empty note, with the caret in it or not: %j', (next) => {
    for (const carets of [[1, 1], null]) {
      const b = new MarkdownBridge();
      const doc = apply(b, b.load('Text'), '', carets);
      expect(b.toMarkdown(doc)).toBe('');
      expect(b.toMarkdown(apply(b, doc, next, carets))).toBe(next);
    }
  });
  test('nothing changed', () => {
    const b = new MarkdownBridge();
    const doc = b.load('# A\n\nB');
    expect(b.splice(doc, '# A\n\nB')).toBe(null);
    const empty = b.load('');
    expect(b.splice(empty, '')).toBe(null);
    expect(b.splice(empty, '', null)).toBe(null);
  });
  test('a local edit after an outside one keeps the outside text', () => {
    const b = new MarkdownBridge();
    let doc = b.load('One *x*\n\nTwo\n\nThree');
    doc = apply(b, doc, 'One *x*\n\nTwo!\n\nThree');
    const tr = new Transform(doc).insert(doc.content.size - 1, doc.type.schema.text('Z'));
    expect(b.toMarkdown(tr.doc)).toBe('One *x*\n\nTwo!\n\nThreeZ');
  });

  // A new empty paragraph has the caret, and the next words belong there.
  describe('a new empty paragraph stays when someone else types', () => {
    test.each([
      ['above it', 'one more\n\ntwo\n\n\nthree', ['one more', 'two', '', 'three']],
      ['below it', 'one\n\ntwo\n\n\nthree more', ['one', 'two', '', 'three more']],
      ['in the paragraph before it', 'one\n\ntwo more\n\n\nthree', ['one', 'two more', '', 'three']],
      ['everywhere else at once', 'one 1\n\ntwo 2\n\n\nthree 3\n\nfour', ['one 1', 'two 2', '', 'three 3', 'four']],
      ['and splits the paragraph before it', 'one\n\nt\n\nwo\n\n\nthree', ['one', 't', 'wo', '', 'three']],
      ['and takes it out', 'one\n\ntwo\n\nthree!', ['one', 'two', '', 'three!']],
      ['and deletes everything', '', ['']],
    ])('%s', (_name, md, blocks) => {
      const b = new MarkdownBridge();
      const start = b.load('one\n\ntwo\n\nthree');
      const open = new Transform(start).insert(start.child(0).nodeSize + start.child(1).nodeSize, b.schema.nodes.paragraph.create()).doc;
      expect(b.toMarkdown(open)).toBe('one\n\ntwo\n\n\nthree');
      const at = open.child(0).nodeSize + open.child(1).nodeSize + 1;
      const after = apply(b, open, md, [at, at]);
      expect(after.content.content.map((n) => n.textContent)).toEqual(blocks);
      const caret = after.at(at);
      expect(after.resolve(caret).parent.content.size).toBe(0);
      // Everything below it is still found in the Markdown.
      after.forEach((n, p) => n.content.size && expect(md.slice(b.posToOffset(after, p + 1)).startsWith(n.textContent)).toBe(true));
      // The words typed there land there.
      const typed = b.toMarkdown(new Transform(after).insert(caret, b.schema.text('NEW')).doc).split('\n\n');
      expect(typed).toEqual(blocks.map((x) => x || 'NEW'));
    });
    test('and other people see the caret there, not at the end of the note', () => {
      const b = new MarkdownBridge();
      const start = b.load('one\n\ntwo');
      const open = new Transform(start).insert(start.child(0).nodeSize, b.schema.nodes.paragraph.create()).doc;
      expect(b.toMarkdown(open)).toBe('one\n\n\ntwo');
      const at = start.child(0).nodeSize + 1;
      expect(b.posToOffset(open, at)).toBe('one\n\n'.length);
      expect(b.offsetToPos(open, 'one\n\n'.length)).toBe(at);
      // Nor at the end of it, when nothing is written of it yet.
      const last = new Transform(start).insert(start.content.size, b.schema.nodes.paragraph.create()).doc;
      expect(b.toMarkdown(last)).toBe('one\n\ntwo');
      expect(b.posToOffset(last, start.content.size + 1)).toBe('one\n\ntwo'.length);
    });
    test('but not when nobody is typing here', () => {
      const b = new MarkdownBridge();
      const start = b.load('one');
      const open = new Transform(start).insert(start.content.size, b.schema.nodes.paragraph.create()).doc;
      b.toMarkdown(open);
      expect(apply(b, open, 'one\n\ntwo', null).eq(fresh('one\n\ntwo'))).toBe(true);
    });
  });
  // What Markdown doesn't say is on the screen all the same, and must not go under the hands of who types it.
  test.each([
    ['a space at the end, and someone writes in the same paragraph', 'one two\n\nend', 'two', ' ', 'one! two\n\nend', 'one! two '],
    ['a space at the end of an item, and someone writes in another', '- one\n- two', 'one', ' ', '- one\n- two!', 'one two!'],
    ['a space at the end of an item, and someone writes in it', '- one\n- two', 'one', ' ', '- no one\n- two', 'no one two'],
    ['bold with a space at its end', 'a **bold**\n\nend', 'bold', ' ', 'a **bold**\n\nend!', 'a bold '],
  ])('%s', (_name, was, word, typed, next, want) => {
    const b = new MarkdownBridge();
    const doc = b.load(was);
    let at;
    doc.descendants((n, p) => void (n.isText && n.text.includes(word) && (at = [p + n.text.indexOf(word) + word.length, n.marks])));
    const open = new Transform(doc).insert(at[0], b.schema.text(typed, at[1])).doc;
    expect(b.toMarkdown(open)).toBe(was);
    const after = apply(b, open, next, [at[0] + 1, at[0] + 1]);
    expect(after.firstChild.textBetween(0, after.firstChild.content.size, '')).toBe(want);
    expect(b.toMarkdown(after)).toBe(next);
  });
  test('a line break just typed at the end of a paragraph stays when someone types elsewhere', () => {
    const b = new MarkdownBridge();
    const start = b.load('one\n\ntwo');
    const open = new Transform(start).insert(4, b.schema.nodes.hardBreak.create()).doc;
    b.toMarkdown(open);
    const after = apply(b, open, 'one\n\ntwo more');
    expect(after.child(0)).toBe(open.child(0));
    expect(after.child(1).textContent).toBe('two more');
  });
  test('the caret stays in its item when someone types in another one of the same list', () => {
    const b = new MarkdownBridge();
    const doc = b.load('- a\n-\n- c');
    const caret = 8; // in the empty item
    expect(doc.resolve(caret).parent.content.size).toBe(0);
    const after = apply(b, doc, '- a and more\n-\n- c');
    expect(after.eq(fresh('- a and more\n-\n- c'))).toBe(true);
    expect(after.resolve(after.at(caret)).parent.content.size).toBe(0);
  });

  test('any two notes: the open document becomes the incoming one', () => {
    const random = rng(4242);
    const pick = (list) => list[Math.floor(random() * list.length)];
    const blocks = [...new Set(corpus.slice(0, 24).flatMap(([, md]) => md.split('\n\n')))].filter((x) => x.trim() && x.length < 300);
    for (let n = 0; n < 300; n++) {
      const from = Array.from({ length: 1 + Math.floor(random() * 6) }, () => pick(blocks));
      const to = [...from];
      for (let k = Math.floor(random() * 4); k >= 0; k--) to.splice(Math.floor(random() * (to.length + 1)), Math.floor(random() * 2), ...(random() < 0.6 ? [pick(blocks)] : []));
      if (random() < 0.5 && to.length) to[0] = to[0].slice(0, 5) + 'x' + to[0].slice(5);
      const b = new MarkdownBridge();
      const [a, z] = [from, to].map((x) => x.join('\n\n'));
      const after = apply(b, b.load(a), z);
      after.check();
      expect(JSON.stringify(after.toJSON()), JSON.stringify([a, z])).toBe(JSON.stringify(fresh(z).toJSON()));
      expect(b.toMarkdown(after)).toBe(z);
    }
  });
});
