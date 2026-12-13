// Markdown pipe tables: find the one around the caret, and write rows back as aligned Markdown.

const splitRow = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'));

const isSep = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);

export function findTableAt(md, caret) {
  const lines = md.split('\n');
  let pos = 0;
  let idx = 0;
  for (; idx < lines.length; idx++) {
    if (caret <= pos + lines[idx].length) break;
    pos += lines[idx].length + 1;
  }
  const isRow = (l) => l != null && l.includes('|');
  if (!isRow(lines[idx])) return null;
  let a = idx;
  let b = idx;
  while (a > 0 && isRow(lines[a - 1])) a--;
  while (b < lines.length - 1 && isRow(lines[b + 1])) b++;
  const block = lines.slice(a, b + 1);
  if (block.length < 2 || !isSep(block[1])) return null;
  const start = lines.slice(0, a).join('\n').length + (a ? 1 : 0);
  const end = start + block.join('\n').length;
  const rows = [block[0], ...block.slice(2)].map(splitRow);
  const cols = Math.max(...rows.map((r) => r.length));
  return { start, end, rows: rows.map((r) => [...r, ...Array(cols - r.length).fill('')]) };
}

export function toMarkdown(rows) {
  const cols = rows[0].length;
  const esc = (c) => (c || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const widths = Array.from({ length: cols }, (_, j) => Math.max(3, ...rows.map((r) => esc(r[j]).length)));
  const line = (r) => `| ${r.map((c, j) => esc(c).padEnd(widths[j])).join(' | ')} |`;
  return [line(rows[0]), `| ${widths.map((w) => '-'.repeat(w)).join(' | ')} |`, ...rows.slice(1).map(line)].join('\n');
}
