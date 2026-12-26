import { getSchema } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import { FEATURES, schemaExtensions } from '../extensions';
import { pieces, rebase } from '../../merge';
import { makeParser, mdast } from './parse';
import { makeSerializer } from './serialize';
import { plainText } from './plainText';

const KEEP_MAX = 10000; // letters in a block whose own way of writing is kept (see keep): checking takes time with every key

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
  // changes to the open document, so the caret, undo history and node views elsewhere in the note stay
  // as they are. Open blocks and incoming ones are lined up by their Markdown, not by what is in them:
  // an open block can hold what Markdown doesn't say (a new empty paragraph, a line break just typed at
  // the end of one), and as long as nobody else changed it, it stays exactly so. `typing`: the caret is in
  // the note; without it, empty paragraphs go.
  // Returns null when nothing changed, else [{ from, to, slice }] to replace in `doc`, last first.
  // Call adopt() with the result afterwards.
  splice(doc, md, typing = true) {
    const open = this.entries.length === doc.childCount ? this.entries : doc.content.content.map((node) => ({ node, src: this.serializeBlock(node) }));
    this.load(md);
    const [blank] = this.entries;
    const said = open.filter((e) => e.src !== '');
    const next = this.entries.filter((e) => e.src !== '');
    const pair = new Map(); // open block -> the incoming one in its place
    const after = new Map(); // open block (null: the start of the note) -> new ones that come after it
    let i = 0;
    let j = 0;
    for (const [start, end, { length }] of [...pieces(said.map((e) => e.src), next.map((e) => e.src)), [said.length, said.length, []]]) {
      while (i < start) pair.set(said[i++], next[j++]);
      const to = j + length;
      while (i < end && j < to) pair.set(said[i++], next[j++]);
      if (j < to) after.set(said[i - 1] ?? null, next.slice(j, to));
      i = end;
      j = to;
    }
    this.entries = [];
    const changes = [];
    // Whole blocks in place of others. Neighbouring changes are one: a document can't be without any block in between.
    const swap = (from, to, nodes) => {
      const last = changes.at(-1);
      if (last?.nodes && last.to === from) {
        from = last.from;
        nodes = last.nodes.concat(nodes);
        changes.pop();
      }
      changes.push({ from, to, nodes, slice: new Slice(Fragment.from(nodes), 0, 0) });
    };
    const add = (pos, list = []) => {
      if (list.length) swap(pos, pos, list.map((e) => e.node));
      this.entries.push(...list);
    };
    let pos = 0;
    add(0, after.get(null));
    for (const e of open) {
      const now = pair.get(e);
      const { node } = e;
      if (e.src === '' && (typing || (!next.length && !this.entries.length))) this.entries.push(e);
      else if (now && ((now.src === e.src && now.node.type === node.type) || now.node.eq(node))) this.entries.push({ ...now, node });
      else if (now) {
        const list = this.theirs(pos, e, now.node);
        changes.push(...list);
        this.entries.push(list.length ? now : { ...now, node }); // (with no change, nobody calls adopt())
      } else swap(pos, pos + node.nodeSize, []);
      pos += node.nodeSize;
      add(pos, after.get(e));
    }
    if (!this.entries.length) add(pos, [blank]);
    this.reindex();
    return changes.length ? changes.reverse() : null;
  }

  // What someone else changed in the open block `e`, as changes to it. An open block can hold what its Markdown doesn't
  // say (a space at the end of a table cell, a new empty line in a quote, a web address that isn't a link yet): that
  // stays, unless they changed that very place.
  theirs(pos, e, next) {
    const all = [difference(pos, e.node, next)];
    if (e.src.length > KEEP_MAX) return all;
    const { blocks } = this.parseBlocks(e.src);
    if (blocks.length !== 1 || blocks[0].node.eq(e.node)) return all;
    const list = onto(0, blocks[0].node, e.node, next);
    if (!list) return all;
    try {
      let node = Fragment.from(e.node);
      for (const c of [...list].reverse()) node = node.replaceChild(0, node.firstChild.replace(c.from - 1, c.to - 1, c.slice));
      const back = this.parseBlocks(this.write(node.firstChild).own).blocks;
      if (back.length !== 1 || !back[0].node.eq(next)) return all;
    } catch {
      return all;
    }
    return list.map((c) => ({ ...c, from: pos + c.from, to: pos + c.to }));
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
      const was = pre + k < old.length - suf ? old[pre + k] : null;
      // A block that is back to how it was when the note opened (undo, or typed back) gets its original text.
      const orig = this.original(node);
      if (orig) return { ...orig, node };
      const { own, plain } = this.write(node);
      return { node, fresh: true, own, plain, src: plain ? own : this.keep(node, own, was), sep: was?.sep ?? '\n\n', pair: was?.pair ?? null };
    });
    const entries = [...old.slice(0, pre), ...mid, ...old.slice(old.length - suf)];
    this.entries = entries;
    this.md = this.join(entries);
    return this.md;
  }

  // One edited block -> its Markdown as this editor writes it. A block that can't be written keeps its text, as plain
  // lines: a fault in one block never stops the note from saving.
  write(node) {
    try {
      return { own: this.serializeBlock(node), plain: false };
    } catch (e) {
      console.error(e);
      return { own: plainText(node), plain: true };
    }
  }

  // Whether a block in the Markdown last written lost its formatting that way.
  get plain() {
    return this.entries.some((e) => e.plain);
  }

  // The Markdown of an edited block. `own`: as this editor writes it. `was`: the block before the edit, which may have
  // been written otherwise: a list indented another way, or the words someone is typing in the Markdown field right now,
  // with a space at the end. Then only the edit goes into that, and the rest stays as it is (but a space written as
  // &#x20; at the end of a line becomes a plain one again once something follows it).
  keep(node, own, was) {
    if (!was?.src || was.src.length > KEEP_MAX) return own;
    was.own ??= this.write(was.node).own;
    if (was.own === was.src) return own;
    const src = rebase(was.own, own, was.src).replace(/([^\s;])&#x20;(?=[^\s&])/g, '$1 ');
    const { blocks, lead, trail } = this.parseBlocks(src);
    if (blocks.length !== 1 || lead || trail) return own;
    const [{ node: read }] = blocks;
    return read.eq(node) || this.parseBlocks(own).blocks[0]?.node.eq(read) ? src : own;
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
    if (!b) {
      // A new empty paragraph has no Markdown yet: the end of the text above it.
      const ends = new Map(this.blockOffsets().map((o) => [o.node, o.end]));
      let above = this.lead.length;
      doc.forEach((node, at) => at < pos && (above = ends.get(node) ?? above));
      return above;
    }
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

// The part of an open block (at `pos` in the document) that differs from the incoming one.
function difference(pos, open, next) {
  const start = open.sameMarkup(next) ? open.content.findDiffStart(next.content) : null;
  if (start !== null) {
    let { a, b } = open.content.findDiffEnd(next.content);
    // The same letters can count from both ends ("aa" -> "aaa").
    const twice = Math.max(0, start - Math.min(a, b));
    a += twice;
    b += twice;
    const slice = next.slice(start, b);
    try {
      if (open.replace(start, a, slice).eq(next)) return { from: pos + 1 + start, to: pos + 1 + a, slice };
    } catch {
      /* the pieces don't fit together: the whole block, then */
    }
  }
  return { from: pos, to: pos + open.nodeSize, slice: new Slice(Fragment.from(next), 0, 0) };
}

// The change from `said` to `next`, made to `open` instead (at `pos`), which is another change of `said`. null when
// both changed the same place.
function onto(pos, said, open, next) {
  if (said.eq(next)) return [];
  if (said.eq(open)) return [difference(pos, open, next)];
  if (!said.sameMarkup(open) || !said.sameMarkup(next)) return null;
  const mine = difference(0, said, open);
  const their = difference(0, said, next);
  const by = their.to <= mine.from ? 0 : their.from >= mine.to ? open.nodeSize - said.nodeSize : null;
  if (by !== null) return [{ from: pos + their.from + by, to: pos + their.to + by, slice: their.slice }];
  if (said.isTextblock || said.childCount !== open.childCount || said.childCount !== next.childCount) return null;
  const out = [];
  let at = pos + 1;
  for (let i = 0; i < said.childCount; i++) {
    const list = onto(at, said.child(i), open.child(i), next.child(i));
    if (!list) return null;
    out.push(...list);
    at += open.child(i).nodeSize;
  }
  return out;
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
  // A space at the start or end of a paragraph, or a letter right after some marks, is written as &#x20;.
  const coded = src.includes('&#x');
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
        let hit = find(n.text[i]);
        let len = 1;
        if (coded) {
          const code = `&#x${n.text.charCodeAt(i).toString(16).toUpperCase()};`;
          const k = src.slice(j, j + 80).indexOf(code);
          if (k >= 0 && (j + k <= hit || src[hit] !== n.text[i])) [hit, len] = [j + k, code.length];
        }
        out.push([pos + i, hit, len]);
        j = hit + len;
      }
    } else if (n.isLeaf) {
      const md = ATOM_MD[n.type.name]?.(n) || '';
      const hit = find(md);
      // An atom's Markdown runs to its closing mark; take the rest of a known form, else just the start.
      const close = n.type.name === 'wikiLink' ? src.indexOf(']]', hit) + 2 : n.type.name === 'mathInline' ? src.indexOf('$', hit + 1) + 1 : hit + md.length;
      const len = Math.max(1, (close > hit ? close : hit + md.length) - hit);
      out.push([pos, hit, len]);
      j = hit + len;
    } else if (n.isTextblock && !n.content.size && /Item$/.test(parent.type.name)) {
      // An empty list item: the end of its line.
      while (src[j] === '\n') j++;
      while (j < src.length && src[j] !== '\n') j++;
      out.push([pos + 1, j, 0]);
    }
    return true;
  });
  return out;
}

function pairOf(blocks, i) {
  return i + 1 < blocks.length ? `${blocks[i].node.type.name}>${blocks[i + 1].node.type.name}` : null;
}

export { mdast };
