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
  for (const e of b.entries) if (e.node.type.name !== 'rawBlock') Object.assign(e, { src: b.write(e.node).own, fresh: true });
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
// - Markdown can't end a paragraph with a line break, and marks on a line break don't show;
// - bold and the like can't start or end with a space, a sign, code or a chip everywhere (see marks.js).
export function normal(node) {
  const flat = (n, inLine) => {
    const cell = n.type === 'tableCell' || n.type === 'tableHeader';
    if (cell) n = { ...n, content: n.content.flatMap(linesOf) };
    const line = inLine || cell || n.type === 'heading';
    if (line && n.type === 'hardBreak') return { type: 'text', text: ' ', ...(n.marks ? { marks: n.marks.filter((m) => m.type !== 'code') } : {}) };
    if (n.type === 'hardBreak') return { type: 'hardBreak' };
    if (n.content) {
      const content = n.content.map((c) => flat(c, line));
      n.content = n.type === 'paragraph' || n.type === 'heading' ? closely(content) : content;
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

// The content of a line without what can't be kept at its ends and at those of its marks.
function closely(content) {
  const list = content.flatMap((c) => (c.type === 'text' ? [...c.text].map((text) => ({ ...c, text })) : [c]));
  const space = (c) => !c || c.type === 'hardBreak' || (c.type === 'text' && !c.text.trim() && !c.marks?.some((m) => m.type === 'code'));
  while (list.length && space(list.at(-1))) list.pop();
  const out = list.filter((c, i) => {
    if (c.type === 'hardBreak' || !space(c)) return true;
    const from = list.findLastIndex((x, k) => k < i && !space(x));
    const to = list.findIndex((x, k) => k > i && !space(x));
    return from >= 0 && !list.slice(from + 1, to).some((x) => x.type === 'hardBreak');
  });
  const letter = (c) => c.type === 'text' && /[\p{L}\p{N}]/u.test(c.text) && !c.marks?.some((m) => m.type === 'code');
  for (const type of ['bold', 'italic', 'strike']) {
    const has = (i) => out[i]?.marks?.some((m) => m.type === type);
    const drop = (i) => (out[i] = { ...out[i], marks: out[i].marks.filter((m) => m.type !== type) });
    for (let i = 0; i < out.length; i++) {
      if (!has(i)) continue;
      let end = i;
      while (has(end + 1)) end++;
      let last = end;
      while (i <= last && !letter(out[i])) drop(i++);
      while (last > i && !letter(out[last])) drop(last--);
      i = end;
    }
  }
  return out.reduce((all, c) => {
    if (c.marks && !c.marks.length) delete c.marks;
    const last = all.at(-1);
    if (c.type === 'text' && last?.type === 'text' && JSON.stringify(c.marks) === JSON.stringify(last.marks)) last.text += c.text;
    else all.push({ ...c });
    return all;
  }, []);
}
