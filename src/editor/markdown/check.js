import { MarkdownBridge } from './bridge';

// Checks one note against the bridge, the way the test suite does (used by the editor test page to
// check every note on this device, and by the tests):
// - unchanged: opening and closing the note gives back exactly the same text;
// - rewritten: every editable block, written out again, reads back the same.
export function checkNote(md) {
  const b = new MarkdownBridge();
  const doc = b.load(md);
  const unchanged = b.toMarkdown(doc) === md;
  const raw = doc.content.content.filter((n) => n.type.name === 'rawBlock').length;
  return { unchanged, raw, problems: blockProblems(md) };
}

export function rewriteAll(md) {
  const b = new MarkdownBridge();
  const doc = b.load(md);
  for (const e of b.entries) if (e.node.type.name !== 'rawBlock') Object.assign(e, { src: b.serializeBlock(e.node), fresh: true });
  return { doc, out: b.join(b.entries) };
}

export function blockProblems(md) {
  const { doc, out } = rewriteAll(md);
  const { doc: back, out: again } = rewriteAll(out);
  const problems = [];
  const kids = (d) => d.content.content.filter((n) => !(n.type.name === 'paragraph' && !n.content.size));
  const a = kids(doc);
  const z = kids(back);
  a.forEach((node, i) => {
    if (!z[i] || JSON.stringify(normal(z[i])) !== JSON.stringify(normal(node))) problems.push({ block: node.toJSON(), back: z[i]?.toJSON(), out });
  });
  if (a.length !== z.length) problems.push({ count: [a.length, z.length], out });
  if (!problems.length && again !== out) problems.push({ out, again });
  return problems;
}

// A block as JSON, with the differences Markdown can't keep taken out:
// - typing "[[x]]" or a due date as plain text becomes a link or a chip when read back;
// - a heading holds one line, so a line break there is written as a space;
// - in a table cell a line break starts a new paragraph, and GFM trims the spaces around a cell's text;
// - Markdown can't end a paragraph with a line break, and marks on a line break don't show.
export function normal(node) {
  const flat = (n, inLine) => {
    const cell = n.type === 'tableCell' || n.type === 'tableHeader';
    if (cell) n = { ...n, content: n.content.flatMap(linesOf) };
    const line = inLine || cell || n.type === 'heading';
    if (line && n.type === 'hardBreak') return { type: 'text', text: ' ', ...(n.marks ? { marks: n.marks.filter((m) => m.type !== 'code') } : {}) };
    if (n.type === 'hardBreak') return { type: 'hardBreak' };
    if (n.content) {
      const out = [];
      for (const c of n.content.map((c) => flat(c, line))) {
        if (c.marks && !c.marks.length) delete c.marks;
        const last = out[out.length - 1];
        if (c.type === 'text' && last?.type === 'text' && JSON.stringify(c.marks || []) === JSON.stringify(last.marks || [])) last.text += c.text;
        else out.push(c);
      }
      while (out.length && out[out.length - 1].type === 'hardBreak') out.pop();
      if (line && (n.type === 'paragraph' || n.type === 'heading')) {
        const t = out.filter((c) => c.type !== 'text' || c.text.trim() || out.length === 1);
        if (t[0]?.type === 'text') t[0] = { ...t[0], text: t[0].text.trimStart() };
        const l = t.length - 1;
        if (t[l]?.type === 'text') t[l] = { ...t[l], text: t[l].text.trimEnd() };
        out.splice(0, out.length, ...t.filter((c) => c.type !== 'text' || c.text));
      }
      n.content = out;
    }
    const mk = n.marks ? { marks: n.marks } : {};
    if (n.type === 'wikiLink') return { type: 'text', text: `[[${n.attrs.target}${n.attrs.alias ? `|${n.attrs.alias}` : ''}]]`, ...mk };
    if (n.type === 'dueDate') return { type: 'text', text: n.attrs.raw || `📅 ${n.attrs.date}`, ...mk };
    return n;
  };
  return flat(node.toJSON());
}

// A paragraph as one paragraph per line.
function linesOf({ content = [], ...p }) {
  const lines = [[]];
  for (const c of content) {
    if (c.type === 'hardBreak') lines.push([]);
    else lines[lines.length - 1].push(c);
  }
  return lines.map((l) => (l.length ? { ...p, content: l } : p));
}
