import { unified } from 'unified';
import remarkParse from 'remark-parse';
import { GFM } from '../../markdown/gfm';
import remarkMath from '../../markdown/remarkMath';
import remarkBreaks from 'remark-breaks';
import { remarkLazyLines } from '../../markdown/lazyLines';
import { UNSUPPORTED } from './errors';

// Markdown -> editor document. Uses the same remark plugins as the note preview, so the editor reads a
// note exactly the way the preview shows it.
const processor = unified().use(remarkParse).use(GFM).use(remarkMath).use(remarkLazyLines).use(remarkBreaks);

const BOM = '\ufeff';

export function mdast(md) {
  return processor.runSync(processor.parse(md), md);
}

// Splits the note into its top-level blocks: each block's exact source, and the text between blocks.
// Concatenating lead + (src + sep)... + trail gives back the note byte for byte.
export function segment(md, tree) {
  const kids = tree.children.filter((n) => n.position);
  const out = [];
  let prevEnd = 0;
  for (let i = 0; i < kids.length; i++) {
    const n = kids[i];
    const nextStart = i + 1 < kids.length ? kids[i + 1].position.start.offset : md.length;
    let start = Math.max(n.position.start.offset, prevEnd);
    // remarkLazyLines splits a list around a lazy line, so siblings can share source ranges: clip them.
    let end = Math.min(n.position.end.offset, nextStart > start ? nextStart : n.position.end.offset);
    end = Math.max(end, start);
    // Line breaks at the edges belong to the gaps between blocks; the indent before the block's first
    // line belongs to the block (its other lines are indented to match).
    while (start < end && /[\r\n]/.test(md[start])) start++;
    while (start > prevEnd && /[ \t]/.test(md[start - 1])) start--;
    while (end > start && /[\r\n]/.test(md[end - 1])) end--;
    out.push({ node: n, start, end });
    prevEnd = end;
  }
  return out;
}

export function makeParser(schema, features) {
  const blockMap = {};
  const inlineMap = {};
  const markMap = {};
  const textRules = [];
  for (const f of features) {
    for (const [k, fn] of Object.entries(f.block || {})) blockMap[k] ||= fn;
    for (const [k, fn] of Object.entries(f.inline || {})) (inlineMap[k] ||= []).push(fn);
    for (const [k, fn] of Object.entries(f.marks || {})) markMap[k] ||= fn;
    textRules.push(...(f.text || []));
  }

  function splitText(value, marks) {
    const out = [];
    let rest = value;
    while (rest) {
      let best = null;
      for (const rule of textRules) {
        rule.re.lastIndex = 0;
        const m = rule.re.exec(rest);
        if (m && (!best || m.index < best.m.index)) best = { m, rule };
      }
      if (!best) break;
      if (best.m.index) out.push({ type: 'text', text: rest.slice(0, best.m.index), marks });
      out.push({ ...best.rule.make(best.m), marks });
      rest = rest.slice(best.m.index + best.m[0].length);
    }
    if (rest) out.push({ type: 'text', text: rest, marks });
    return out;
  }

  function makeCtx(src) {
    const ctx = {
      src,
      blocks(children) {
        return children.map((n) => {
          const fn = blockMap[n.type];
          if (!fn) throw UNSUPPORTED;
          return fn(n, ctx);
        });
      },
      inline(children, marks = []) {
        const out = [];
        for (const n of children) {
          if (n.type === 'text') {
            // A newline left in text (from &#10;) is a line break.
            n.value.split('\n').forEach((part, i) => {
              if (i) out.push({ type: 'hardBreak', marks });
              // An indent someone typed (see marks.js) is spaces again.
              if (!marks.length && (!out.length || out.at(-1).type === 'hardBreak')) part = part.replace(/^\u00a0{2,}/, (s) => ' '.repeat(s.length));
              if (part) out.push(...splitText(part, marks));
            });
            continue;
          }
          let done = false;
          for (const fn of inlineMap[n.type] || []) {
            const r = fn(n, ctx, marks);
            if (r !== undefined) {
              out.push(...r);
              done = true;
              break;
            }
          }
          if (done) continue;
          if (markMap[n.type]) {
            out.push(...ctx.inline(n.children || [], [...marks, markMap[n.type](n)]));
            continue;
          }
          // Anything else inline (HTML, footnote references, [ref] links) stays as typed, if it's on one line.
          const s = n.position && src.slice(n.position.start.offset, n.position.end.offset);
          if (!s || s.includes('\n') || !schema.nodes.rawInline) throw UNSUPPORTED;
          out.push({ type: 'rawInline', attrs: { src: s }, marks });
        }
        return out.map((n) => (n.marks && !n.marks.length ? { ...n, marks: undefined } : n));
      },
    };
    return ctx;
  }

  // One top-level block -> a ProseMirror node; anything that doesn't map (or isn't valid) stays raw.
  function block(n, src, raw) {
    try {
      const fn = blockMap[n.type];
      if (!fn) throw UNSUPPORTED;
      const node = schema.nodeFromJSON(fn(n, makeCtx(src)));
      node.check();
      return node;
    } catch (e) {
      if (e !== UNSUPPORTED && !(e instanceof RangeError)) throw e;
      return schema.nodes.rawBlock.create({ src: raw });
    }
  }

  // Returns the document's top-level blocks with their source, plus the text before and after them.
  return function parse(md) {
    // (A mark that some Windows programs put before the text of a file isn't counted by the Markdown reader: every
    // block would start and end one letter off.)
    if (md.startsWith(BOM)) {
      const rest = parse(md.slice(1));
      return { ...rest, lead: BOM + rest.lead };
    }
    const tree = mdast(md);
    const segs = segment(md, tree);
    const blocks = segs.map((s, i) => ({
      node: block(s.node, md, md.slice(s.start, s.end)),
      src: md.slice(s.start, s.end),
      sep: i + 1 < segs.length ? md.slice(s.end, segs[i + 1].start) : '',
    }));
    const lead = segs.length ? md.slice(0, segs[0].start) : md;
    const trail = segs.length ? md.slice(segs[segs.length - 1].end) : '';
    return { blocks, lead, trail };
  };
}
