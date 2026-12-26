import { describe, test, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import spec from 'commonmark-spec';
import { Fragment, Slice } from '@tiptap/pm/model';
import { Transform } from '@tiptap/pm/transform';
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

describe('outside edits replace only the blocks that changed', () => {
  const apply = (b, doc, md) => {
    const s = b.splice(doc, md);
    if (!s) return doc;
    const tr = new Transform(doc).replaceWith(s.from, s.to, Fragment.from(s.nodes));
    b.adopt(tr.doc);
    return tr.doc;
  };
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
    expect(after.eq(new MarkdownBridge().load(next))).toBe(true);
  });
  test('nothing changed', () => {
    const b = new MarkdownBridge();
    const doc = b.load('# A\n\nB');
    expect(b.splice(doc, '# A\n\nB')).toBe(null);
  });
  test('a local edit after an outside one keeps the outside text', () => {
    const b = new MarkdownBridge();
    let doc = b.load('One *x*\n\nTwo\n\nThree');
    doc = apply(b, doc, 'One *x*\n\nTwo!\n\nThree');
    const tr = new Transform(doc).insert(doc.content.size - 1, doc.type.schema.text('Z'));
    expect(b.toMarkdown(tr.doc)).toBe('One *x*\n\nTwo!\n\nThreeZ');
  });
});
