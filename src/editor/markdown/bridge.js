import { getSchema } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import { FEATURES, schemaExtensions } from '../extensions';
import { pieces, rebase } from '../../merge';
import { makeParser, mdast } from './parse';
import { makeSerializer } from './serialize';
import { plainText } from './plainText';

const CODE = /&#x[\dA-F]+;/;
const CODE_BUT_SPACE = /&#x(?!20;[*_~]*(?:\n|$))[\dA-F]+;/;
const KEEP_MAX = 10000; // letters in a block whose own way of writing is kept (see keep): checking takes time with every key

/**
 * The empty paragraphs that the editor itself opened, for a caret with nowhere to go (see plugins/closedBlocks.js). One
 * is no part of the note until something is in it: moving the caret never changes what is saved.
 */
export const helperLines = new WeakSet();

// Keeps a note's Markdown and its editor document in step.
//
// The note is a list of top-level blocks. Each remembers the exact Markdown it came from and the text
// that followed it. ProseMirror keeps a block that wasn't edited as the same object from one edit to
// the next, so when the document is turned back into Markdown, untouched blocks are copied as they
// were and only edited blocks are written out again. Opening and closing a note never changes it, and
// an edit changes only the blocks it touched.
//
// Blank lines: blocks are one blank line apart, and every one more is an empty paragraph in the document, in both
// directions. Empty paragraphs before the first block and after the last one (the new line someone has just made, and
// is about to type in) aren't written, nor are the editor's own (`helper`).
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
    this.entries = blocks.flatMap((b, i) => [{ ...b, pair: pairOf(blocks, i) }, ...Array.from({ length: moreLines(b.sep) }, () => this.blank())]);
    if (!blocks.length) this.entries = [this.blank()];
    const doc = this.schema.nodes.doc.create(
      null,
      this.entries.map((e) => e.node),
    );
    this.lead = lead;
    this.trail = trail;
    this.md = md;
    this.reindex();
    return doc;
  }

  blank() {
    return { node: this.schema.nodes.paragraph.create(), src: '', sep: '', pair: null };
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
  // an open block can hold what Markdown doesn't say (a space or a line break just typed at the end of one),
  // and as long as nobody else changed it, it stays exactly so. `carets`: where the caret (and the other end of the
  // selection) is, when someone is typing here; null when not, and then the empty paragraphs that aren't written go.
  // Returns null when nothing changed, else [{ from, to, slice }] to replace in `doc`, last first.
  // Call adopt() with the result afterwards.
  splice(doc, md, carets = []) {
    const open = this.entries.length === doc.childCount ? this.entries : doc.content.content.map((node) => ({ node, src: this.write(node).own }));
    this.load(md);
    const incoming = this.entries;
    const said = open.filter((e) => e.src !== '');
    const next = incoming.filter((e) => e.src !== '');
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
    // The document as it will be, with the open blocks that go: { e: open block, now: the incoming one }.
    const added = (e) => (after.get(e) || []).map((now) => ({ now }));
    let pos = 0;
    const list = open.flatMap((e) => {
      const from = pos;
      pos += e.node.nodeSize;
      return [{ e, now: pair.get(e), gone: e.src !== '' && !pair.has(e), caret: !!carets?.some((c) => c > from && c < pos) }, ...added(e)];
    });
    list.unshift(...added(null));
    emptyLines(list, open, incoming, !!carets, () => this.blank());
    if (list.every((x) => x.gone)) {
      const [blank] = list.filter((x) => x.e.src === '');
      if (blank) blank.gone = false;
      else list.push({ now: this.blank() });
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
    pos = 0;
    for (const { e, now, gone, unsaid } of list) {
      if (!e) {
        swap(pos, pos, [now.node]);
        this.entries.push(now);
        continue;
      }
      const { node } = e;
      if (gone) swap(pos, pos + node.nodeSize, []);
      else if (!now) this.entries.push({ ...e, unsaid });
      else if ((now.src === e.src && now.node.type === node.type) || now.node.eq(node)) this.entries.push({ ...now, node });
      else {
        const theirs = this.theirs(pos, e, now.node);
        changes.push(...theirs);
        this.entries.push(theirs.length ? { ...now, outside: true } : { ...now, node }); // (with no change, nobody calls adopt())
      }
      pos += node.nodeSize;
    }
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
      const { own } = this.write(node.firstChild);
      const back = this.parseBlocks(own).blocks;
      // (The same text will do: `next` can end in a space, when someone types in the app from before December 2026.)
      if ((back.length !== 1 || !back[0].node.eq(next)) && own !== this.write(next).own) return all;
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
      const was = pre + k < old.length - suf ? old[pre + k].kept || old[pre + k] : null;
      const helper = !!was?.helper || helperLines.has(node);
      // A block that is back to how it was when the note opened (undo, or typed back) gets its original text.
      const orig = this.original(node);
      if (orig) return { ...orig, node, helper };
      const { own, plain } = this.write(node);
      return { node, helper, fresh: true, own, plain, src: plain ? own : this.keep(node, own, was), sep: was?.sep ?? '\n\n', pair: was?.pair ?? null, outside: was?.outside };
    });
    const entries = [...old.slice(0, pre), ...mid, ...old.slice(old.length - suf)].map((e) => (!e.unsaid === !e.helper ? e : { ...e, unsaid: !!e.helper }));
    this.entries = this.apart(entries);
    this.md = this.join(this.entries);
    return this.md;
  }

  // Two lists with only blank lines between them would be read as one, unless their signs differ (- and *, 1. and 1)).
  // And a block that starts with spaces would be a part of a list that comes to stand above it, and all that comes to
  // stand under code without an end a part of the code. Such a block is written in another way, but only for as long as
  // it has to: `kept` is the block as it was.
  apart(entries) {
    const next = entries.map(() => null); // the block below each one
    entries.reduceRight((below, e, i) => ((next[i] = below), e.src === '' ? below : e), null);
    let last = null;
    return entries.map((now, i) => {
      if (now.src === '') return now;
      const e = now.kept || now;
      const [above, sign] = [listSign(last), listSign(e)];
      const isList = LISTS.has(e.node.type.name);
      const taken = [above, next[i]?.node.type.name === 'rawBlock' && listSign(next[i])]; // (a raw one can't have another sign)
      let node = null;
      if (isList && sign && taken.includes(sign)) node = e.node.type.create({ ...e.node.attrs, bullet: SIGNS.find((s) => s.includes(sign)).find((s) => !taken.includes(s)) }, e.node.content);
      else if (above && (last.fresh || last.pair !== pairName(last, e)) && isUnder(last.src, e.src)) node = e.node;
      else if (next[i] && isOpen(e)) node = e.node;
      if (!node) return (last = e);
      const { own } = this.write(node);
      return (last = now.src === own ? now : { ...e, src: own, own, fresh: true, kept: e });
    });
  }

  // One edited block -> its Markdown as this editor writes it. A block that can't be written keeps its text, as plain
  // lines: a fault in one block never stops the note from saving.
  write(node) {
    try {
      return { own: this.serializeBlock(node, this.named), plain: false };
    } catch (e) {
      console.error(e);
      return { own: plainText(node), plain: true };
    }
  }

  // Whether the note has names for addresses or footnotes ([name]: https://...), kept as raw blocks: any [name] is a link then.
  get named() {
    return this.entries.some((e) => e.node.type.name === 'rawBlock' && e.src.includes(']:'));
  }

  // Whether a block in the Markdown last written lost its formatting that way.
  get plain() {
    return this.entries.some((e) => e.plain);
  }

  // The Markdown of an edited block. `own`: as this editor writes it. `was`: the block before the edit, which may have
  // been written otherwise: a list indented another way, or the words someone is typing in the Markdown field right now,
  // with a space at the end. Then only the edit goes into that, and the rest stays as it is. (Not the codes, &#x20;, that
  // this editor wrote until December 2026: the first edit of a block with them writes it as text. But a space at the end
  // of a line that has just come from someone else is what they are typing right now, in an app from before that.)
  keep(node, own, was) {
    if (!was?.src || was.src.length > KEEP_MAX || (was.outside ? CODE_BUT_SPACE : CODE).test(was.src)) return own;
    was.own ??= this.write(was.node).own;
    if (was.own === was.src) return own;
    const src = rebase(was.own, own, was.src);
    const { blocks, lead, trail } = this.parseBlocks(src);
    if (blocks.length !== 1 || lead || trail) return own;
    const [{ node: read }] = blocks;
    return read.eq(node) || this.parseBlocks(own).blocks[0]?.node.eq(read) || this.write(read).own === own ? src : own;
  }

  join(entries) {
    this.offsets = [];
    let out = this.lead;
    let last = null;
    let blanks = [];
    for (const e of entries) {
      if (e.src === '') {
        if (!e.unsaid) blanks.push(e);
        continue;
      }
      if (last) {
        const gap = gapBetween(last, e, blanks.length);
        // An empty paragraph is where its text would go: after the line end of the block above it, and a blank line.
        let line = gap.indexOf('\n') + 1;
        for (const { node } of blanks) {
          line = gap.indexOf('\n', line) + 1;
          this.offsets.push({ node, start: out.length + line, end: out.length + line });
        }
        out += gap;
      }
      this.offsets.push({ node: e.node, start: out.length, end: out.length + e.src.length });
      out += e.src;
      last = e;
      blanks = [];
    }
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
    if (!b) {
      // Between two blocks: the end of the one above.
      const starts = new Map(this.blockOffsets().map((o) => [o.node, o.start]));
      let above = 1;
      doc.forEach((node, at) => starts.get(node) <= offset && (above = at + Math.max(node.nodeSize - 1, 1)));
      return above;
    }
    const map = alignBlock(b.node, b.pos, this.md.slice(b.start, b.end));
    const rel = offset - b.start;
    if (!map.length || rel < map[0][1]) return map.length ? map[0][0] : b.pos + 1;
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

// How many blank lines more than one there are between two blocks. (As many as make sense in an editor.)
const moreLines = (sep) => Math.min(Math.max(sep.split('\n').length - 3, 0), 100);

// What goes between two blocks with `lines` empty paragraphs in between.
function gapBetween(a, b, lines) {
  // A gap without a blank line only stays if the same kinds of block still meet there (a heading straight over a
  // paragraph, say). Anything else gets a blank line, so blocks can't run together.
  const same = a.pair === pairName(a, b) && (!(a.fresh || b.fresh) || (tightOk(a.node, b.node, b.src) && !(a.node.type.name === 'paragraph' && NO_ITEM.test(b.src))));
  const { sep } = a;
  if (lines === moreLines(sep) && (/\n[ \t\r]*\n/.test(sep) || (sep && same))) return sep;
  return '\n'.repeat(lines + 2);
}

// The empty paragraphs of a document that others have changed (`list`, see splice): between two blocks as many as they
// have there now. Those that aren't in the Markdown stay as long as someone types here, and always the one with the caret.
function emptyLines(list, open, incoming, typing, blank) {
  const isBlock = (e) => e.src !== '';
  const [first, last] = [open.findIndex(isBlock), open.findLastIndex(isBlock)];
  const unwritten = new Set(open.filter((e, i) => i < first || i > last || first < 0 || e.helper));
  const wanted = []; // before the first block, between the first two...
  let n = 0;
  for (const e of incoming) {
    if (isBlock(e)) wanted.push(n);
    n = isBlock(e) ? 0 : n + 1;
  }
  wanted[0] = 0;
  wanted.push(0);
  let gap = [];
  const settle = (at) => {
    const want = wanted.shift() ?? 0;
    const written = gap.filter((x) => !unwritten.has(x.e));
    let over = written.length - want;
    for (const x of written.toReversed()) if (over > 0 && !(typing && x.caret)) [x.gone, over] = [true, over - 1];
    for (const x of written) if (over > 0 && !x.gone) [x.unsaid, over] = [true, over - 1];
    for (const x of gap) if (unwritten.has(x.e)) [x.gone, x.unsaid] = [!typing, true];
    for (; over < 0; over++) list.splice(at, 0, { now: blank() });
    gap = [];
  };
  for (let i = 0; i < list.length; i++) {
    const { e, now, gone } = list[i];
    if (e && !isBlock(e)) gap.push(list[i]);
    else if (now && !gone) {
      const { length } = list;
      settle(i);
      i += list.length - length;
    }
  }
  settle(list.length);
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
// both changed the same place, or a line all of it.
function onto(pos, said, open, next) {
  if (said.eq(next)) return [];
  if (said.eq(open)) return [difference(pos, open, next)];
  if (!said.sameMarkup(open) || !said.sameMarkup(next)) return null;
  const mine = difference(0, said, open);
  const their = difference(0, said, next);
  // Nothing in common: another line in its place (lines came in above it), and the caret belongs in the one further on.
  if (said.isTextblock && said.content.size && their.from <= 1 && their.to >= said.nodeSize - 1) return null;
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
const NO_ITEM = /^\s*(?:[-*+]|\d+[.)])\s*(?:\n|$)/; // a sign alone on its line: "a" over "-" is a heading
// The sign of the list a block is, also of one that stays as typed.
const SIGNS = [['-', '*', '+'], ['.', ')']];
const listSign = (e) => (LISTS.has(e?.node.type.name) || e?.node.type.name === 'rawBlock' ? /^\s*(?:\d+([.)])|([-*+]))(?=\s|$)/.exec(e.src)?.slice(1).find(Boolean) : null);
// Whether `src`, under a list, starts so far to the right that it is a part of its last item.
const isUnder = (list, src) => widthOf(/^[ \t]*/.exec(src)[0]) >= widthOf(/^\s*\S+/.exec(list)[0]) + 1;
// Code or maths without an end, which goes on to the end of the note.
function isOpen({ node, src }) {
  const sign = /^(?:code|math)Block$/.test(node.type.name) && /^ {0,3}(`{3,}|~{3,}|\${2,})/.exec(src)?.[1];
  const end = src.slice(src.lastIndexOf('\n')).trim();
  return !!sign && !(src.includes('\n') && end.startsWith(sign) && !end.replaceAll(sign[0], ''));
}
const widthOf = (s) => s.replace(/\t/g, '    ').length;
function tightOk(a, b, src) {
  const x = a.type.name;
  const y = b.type.name;
  if (x === 'heading' || y === 'heading' || y === 'codeBlock' || (x === 'rawBlock' && a.attrs.src.startsWith('---'))) return true; // (--- is front matter)
  if (x === 'paragraph' && LISTS.has(y)) return y !== 'orderedList' || (b.attrs.start ?? 1) === 1;
  // (Text right under a list is a line of its own, but under what is nested in the last item it is more of that.)
  if (LISTS.has(x) && y === 'paragraph') return a.lastChild.lastChild.type.name === y && !/^\s/.test(src);
  if (LISTS.has(x) && LISTS.has(y)) return true;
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
// Where the spaces at the ends of the lines of a text block at `start` are.
function lineEnds(block, start) {
  const text = block.isTextblock ? block.textBetween(0, block.content.size, undefined, (n) => (n.type.name === 'hardBreak' ? '\n' : '\ufffc')) : '';
  const isEnd = (pos) =>
    [1, -1].some((step) => {
      let i = pos - start;
      while (text[i] && text[i] !== '\n' && !text[i].trim()) i += step;
      return !text[i] || text[i] === '\n';
    });
  return { end: start + text.trimEnd().length, isEnd };
}
const BR = /<br\s*\/?>/iy; // where a line ends in a table cell
function alignBlock(block, at, src) {
  const out = [];
  let j = 0;
  // Until December 2026 a space at the start or end of a paragraph, or a letter right after some marks, was written as &#x20;.
  const coded = src.includes('&#x');
  const find = (s) => {
    const k = s ? src.indexOf(s, j) : -1;
    return k >= 0 && k - j < 80 ? k : j;
  };
  // Spaces at the ends of a line often aren't in the Markdown, or as spaces that don't break (see marks.js): -1 when
  // there is none before the next word.
  let line = lineEnds(block, at + 1);
  const findSpace = (c) => {
    const m = (c === ' ' ? /[ \u00a0]/ : new RegExp(c)).exec(src.slice(j, j + 80));
    return m && !/[\p{L}\p{N}|\n]/u.test(src.slice(j, j + m.index)) ? j + m.index : -1;
  };
  block.descendants((n, p, parent, i) => {
    const pos = at + 1 + p;
    if (n.isTextblock) line = lineEnds(n, pos + 1);
    if (i > 0 && /cell/.test(parent.type.spec.tableRole)) {
      // The next line of a table cell: past the <br> before it.
      BR.lastIndex = find('<br');
      if (BR.test(src)) j = BR.lastIndex;
      out.push([pos + 1, j, 0]);
    } else if (n.isText) {
      for (let i = 0; i < n.text.length; i++) {
        const c = n.text[i];
        let hit = /\s/.test(c) && line.isEnd(pos + i) ? findSpace(c) : find(c);
        let len = 1;
        if (coded) {
          const code = `&#x${n.text.charCodeAt(i).toString(16).toUpperCase()};`;
          const k = src.slice(j, j + 80).indexOf(code);
          if (k >= 0 && (j + k <= hit || src[hit] !== c)) [hit, len] = [j + k, code.length];
        }
        if (hit < 0) [hit, len] = [j, 0];
        out.push([pos + i, hit, len]);
        j = hit + len;
      }
    } else if (n.type.name === 'hardBreak' && pos >= line.end) {
      out.push([pos, j, 0]); // not written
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

const pairName = (a, b) => `${a.node.type.name}>${b.node.type.name}`;
function pairOf(blocks, i) {
  return i + 1 < blocks.length ? pairName(blocks[i], blocks[i + 1]) : null;
}

export { mdast };
