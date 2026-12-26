import { getSchema } from '@tiptap/core';
import { FEATURES, schemaExtensions } from '../extensions';
import { makeParser, mdast } from './parse';
import { makeSerializer } from './serialize';
import { plainText } from './plainText';

// Keeps a note's Markdown and its editor document in step.
//
// The note is a list of top-level blocks. Each remembers the exact Markdown it came from and the text
// that followed it. ProseMirror keeps a block that wasn't edited as the same object from one edit to
// the next, so when the document is turned back into Markdown, untouched blocks are copied as they
// were and only edited blocks are written out again. Opening and closing a note never changes it, and
// an edit changes only the blocks it touched.
export class MarkdownBridge {
  constructor({ features = FEATURES, schema } = {}) {
    this.features = features;
    this.schema = schema || schemaFor(features);
    this.parseBlocks = makeParser(this.schema, features);
    this.serializeBlock = makeSerializer(features);
    this.entries = [];
    this.lead = '';
    this.trail = '';
    this.md = '';
  }

  // Markdown -> a ProseMirror document (and remember where each block came from).
  load(md) {
    const { blocks, lead, trail } = this.parseBlocks(md);
    const nodes = blocks.map((b) => b.node);
    if (!nodes.length) nodes.push(this.schema.nodes.paragraph.create());
    const doc = this.schema.nodes.doc.create(null, nodes);
    this.entries = blocks.map((b, i) => ({ node: doc.child(i), src: b.src, sep: b.sep, pair: pairOf(blocks, i) }));
    if (!blocks.length) this.entries = [{ node: doc.child(0), src: '', sep: '', pair: null }];
    this.lead = lead;
    this.trail = trail;
    this.md = md;
    this.reindex();
    return doc;
  }

  reindex() {
    this.offsets = null;
    this.originals = new Map();
    for (const e of this.entries) {
      const key = e.node.textContent;
      if (!this.originals.has(key)) this.originals.set(key, []);
      this.originals.get(key).push(e);
    }
  }

  // Markdown from outside (someone else's edit in a live note, a restored version) -> the smallest
  // change to the open document: only the top-level blocks that differ are replaced, so the caret,
  // undo history and node views elsewhere in the note stay as they are. Returns null when nothing
  // changed, else { from, to, nodes } to replace in `doc`. Call adopt() with the result afterwards.
  splice(doc, md) {
    const next = this.load(md);
    const a = doc.childCount;
    const b = next.childCount;
    let pre = 0;
    while (pre < a && pre < b && doc.child(pre).eq(next.child(pre))) pre++;
    let suf = 0;
    while (suf < a - pre && suf < b - pre && doc.child(a - 1 - suf).eq(next.child(b - 1 - suf))) suf++;
    // Blocks that didn't change keep the editor's node objects, so the next save copies their text.
    for (let i = 0; i < pre; i++) this.entries[i].node = doc.child(i);
    for (let i = 0; i < suf; i++) this.entries[b - 1 - i].node = doc.child(a - 1 - i);
    this.reindex();
    if (pre === a && pre === b) return null;
    let from = 0;
    for (let i = 0; i < pre; i++) from += doc.child(i).nodeSize;
    let to = doc.content.size;
    for (let i = 0; i < suf; i++) to -= doc.child(a - 1 - i).nodeSize;
    const nodes = [];
    for (let i = pre; i < b - suf; i++) nodes.push(next.child(i));
    return { from, to, nodes };
  }

  // Markdown -> block nodes, without touching what the bridge remembers (for inserting a snippet:
  // an upload, a pasted note, a table).
  fragment(md) {
    return this.parseBlocks(md).blocks.map((b) => b.node);
  }

  // A ProseMirror document (an edited version of the last one loaded or written) -> Markdown.
  toMarkdown(doc) {
    const old = this.entries;
    const kids = doc.content.content;
    let pre = 0;
    while (pre < kids.length && pre < old.length && kids[pre] === old[pre].node) pre++;
    let suf = 0;
    while (suf < kids.length - pre && suf < old.length - pre && kids[kids.length - 1 - suf] === old[old.length - 1 - suf].node) suf++;
    const mid = kids.slice(pre, kids.length - suf).map((node, k) => {
      const was = old[pre + k];
      // A block that is back to how it was when the note opened (undo, or typed back) gets its original text.
      const orig = this.original(node);
      if (orig) return { ...orig, node };
      return { node, fresh: true, ...this.write(node), sep: was && pre + k < old.length - suf ? was.sep : '\n\n', pair: was && pre + k < old.length - suf ? was.pair : null };
    });
    const entries = [...old.slice(0, pre), ...mid, ...old.slice(old.length - suf)];
    this.entries = entries;
    this.md = this.join(entries);
    return this.md;
  }

  // One edited block -> its Markdown. A block that can't be written keeps its text, as plain lines: a fault in one
  // block never stops the note from saving.
  write(node) {
    try {
      return { src: this.serializeBlock(node) };
    } catch (e) {
      console.error(e);
      return { src: plainText(node), plain: true };
    }
  }

  // Whether a block in the Markdown last written lost its formatting that way.
  get plain() {
    return this.entries.some((e) => e.plain);
  }

  join(entries) {
    const live = entries.filter((e) => e.src !== '');
    this.offsets = [];
    let out = this.lead;
    live.forEach((e, i) => {
      this.offsets.push({ node: e.node, start: out.length, end: out.length + e.src.length });
      out += e.src;
      if (i === live.length - 1) return;
      const pair = `${e.node.type.name}>${live[i + 1].node.type.name}`;
      // A gap without a blank line only stays if the same kinds of block still meet there (a heading
      // straight over a paragraph, say). Anything else gets a blank line, so blocks can't run together.
      const next = live[i + 1];
      const keep = /\n[ \t]*\n/.test(e.sep) || (e.sep && e.pair === pair && (!(e.fresh || next.fresh) || tightOk(e.node, next.node)));
      out += keep ? e.sep : '\n\n';
    });
    return out + this.trail;
  }

  // The editor can tidy a document as it loads it (a table with a short row gets its missing cells).
  // That isn't an edit: the tidied blocks keep the text they were loaded from.
  adopt(doc) {
    if (doc.childCount !== this.entries.length) return;
    this.entries.forEach((e, i) => {
      const node = doc.child(i);
      if (node === e.node) return;
      const list = this.originals?.get(e.node.textContent);
      e.node = node;
      list?.push({ ...e, node });
      if (node.textContent !== list?.[0]?.node.textContent) {
        if (!this.originals.has(node.textContent)) this.originals.set(node.textContent, []);
        this.originals.get(node.textContent).push({ ...e, node });
      }
    });
    this.offsets = null;
  }

  original(node) {
    const list = this.originals?.get(node.textContent);
    const e = list?.find((o) => o.node.eq(node));
    return e && { src: e.src, sep: e.sep, pair: e.pair };
  }

  // Where each top-level block starts and ends in the Markdown last loaded or written.
  blockOffsets() {
    if (!this.offsets) this.join(this.entries);
    return this.offsets;
  }

  // Editor position <-> offset in the Markdown, for the document last loaded or written. Used for
  // cursors in live editing, opening a note at a line, and comments. Exact at block edges; inside a
  // block, characters are matched up with the block's Markdown in order, skipping syntax.
  posToOffset(doc, pos) {
    const b = this.blockAt(doc, (s, e) => pos > s && pos < e);
    if (!b) return pos <= 1 ? this.lead.length : this.md.length - this.trail.length;
    const map = alignBlock(b.node, b.pos, this.md.slice(b.start, b.end));
    if (!map.length || pos <= map[0][0]) return b.start + (map.length ? map[0][1] : 0);
    let at = map[0];
    for (const m of map) if (m[0] <= pos) at = m;
    return b.start + Math.min(at[0] === pos ? at[1] : at[1] + at[2], b.end - b.start);
  }

  offsetToPos(doc, offset) {
    const b = this.blockAt(doc, (_s, _e, o) => offset >= o.start && offset <= o.end);
    if (!b) return offset <= this.lead.length ? 1 : doc.content.size - 1;
    const map = alignBlock(b.node, b.pos, this.md.slice(b.start, b.end));
    const rel = offset - b.start;
    if (!map.length || rel <= map[0][1]) return map.length ? map[0][0] : b.pos + 1;
    let at = map[0];
    for (const m of map) if (m[1] <= rel) at = m;
    return at[1] === rel ? at[0] : Math.min(at[0] + 1, b.pos + b.node.nodeSize - 1);
  }

  blockAt(doc, test) {
    const offs = new Map(this.blockOffsets().map((o) => [o.node, o]));
    let pos = 0;
    for (let i = 0; i < doc.childCount; i++) {
      const node = doc.child(i);
      const o = offs.get(node);
      if (o && test(pos, pos + node.nodeSize, o)) return { node, pos, start: o.start, end: o.end };
      pos += node.nodeSize;
    }
    return null;
  }
}

// One schema per feature list, so documents from different bridges can be compared and mixed.
const schemas = new WeakMap();
function schemaFor(features) {
  if (!schemas.has(features)) schemas.set(features, getSchema(schemaExtensions(features)));
  return schemas.get(features);
}

// Whether a block that was just written can sit right under the one before it (no blank line) and
// still read back as two separate blocks.
const LISTS = new Set(['bulletList', 'taskList', 'orderedList']);
function tightOk(a, b) {
  const x = a.type.name;
  const y = b.type.name;
  if (x === 'heading' || y === 'heading' || y === 'codeBlock') return true;
  if (x === 'paragraph' && LISTS.has(y)) return y !== 'orderedList' || (b.attrs.start ?? 1) === 1;
  if (LISTS.has(x) && (y === 'paragraph' || LISTS.has(y))) return true;
  return false;
}

// [editor position, offset in the block's Markdown, Markdown length] for each character and inline
// atom of a block, found by matching them in order against the block's Markdown.
const ATOM_MD = {
  wikiLink: () => '[[',
  dueDate: (n) => n.attrs.raw || '📅',
  attachment: () => '[📎',
  image: () => '![',
  mathInline: () => '$',
  rawInline: (n) => n.attrs.src,
  hardBreak: () => '\n',
};
const BR = /<br\s*\/?>/iy; // where a line ends in a table cell
function alignBlock(block, at, src) {
  const out = [];
  let j = 0;
  const find = (s) => {
    const k = s ? src.indexOf(s, j) : -1;
    return k >= 0 && k - j < 80 ? k : j;
  };
  block.descendants((n, p, parent, i) => {
    const pos = at + 1 + p;
    if (i > 0 && /cell/.test(parent.type.spec.tableRole)) {
      // The next line of a table cell: past the <br> before it.
      BR.lastIndex = find('<br');
      if (BR.test(src)) j = BR.lastIndex;
      out.push([pos + 1, j, 0]);
    } else if (n.isText) {
      for (let i = 0; i < n.text.length; i++) {
        const hit = find(n.text[i]);
        out.push([pos + i, hit, 1]);
        j = hit + 1;
      }
    } else if (n.isLeaf) {
      const md = ATOM_MD[n.type.name]?.(n) || '';
      const hit = find(md);
      // An atom's Markdown runs to its closing mark; take the rest of a known form, else just the start.
      const close = n.type.name === 'wikiLink' ? src.indexOf(']]', hit) + 2 : n.type.name === 'mathInline' ? src.indexOf('$', hit + 1) + 1 : hit + md.length;
      const len = Math.max(1, (close > hit ? close : hit + md.length) - hit);
      out.push([pos, hit, len]);
      j = hit + len;
    }
    return true;
  });
  return out;
}

function pairOf(blocks, i) {
  return i + 1 < blocks.length ? `${blocks[i].node.type.name}>${blocks[i + 1].node.type.name}` : null;
}

export { mdast };
