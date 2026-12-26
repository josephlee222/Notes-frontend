// Markdown pipe tables for the table dialog: find the one around the caret, and write rows back as aligned
// Markdown. A table is { rows, align }: its cells as text ("\n" for a <br>, see brTags.js) and each column's
// alignment ('left', 'center', 'right' or null). In a text it also has where it is: { start, end, source }.

/** Text with every | that would end a table cell written as `bar`: all but those after an odd number of backslashes. */
export const escapePipes = (text, bar = '\\|') => text.replace(/(\\*)\|/g, (as, slashes) => (slashes.length % 2 ? as : slashes + bar));

const splitRow = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, '\n'));

const isSep = (line) => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line);
const alignOf = (mark) => (/^:-*:$/.test(mark) ? 'center' : mark.endsWith(':') ? 'right' : mark.startsWith(':') ? 'left' : null);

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
  const source = block.join('\n');
  const rows = [block[0], ...block.slice(2)].map(splitRow);
  const cols = Math.max(...rows.map((r) => r.length));
  const marks = splitRow(block[1]);
  return {
    start,
    end: start + source.length,
    source,
    rows: rows.map((r) => [...r, ...Array(cols - r.length).fill('')]),
    align: Array.from({ length: cols }, (_, i) => alignOf(marks[i] || '')),
  };
}

export function toMarkdown(rows, align = []) {
  const cols = rows[0].length;
  const esc = (c) => escapePipes(c || '').replace(/\n/g, '<br>');
  const widths = Array.from({ length: cols }, (_, j) => Math.max(3, ...rows.map((r) => esc(r[j]).length)));
  const line = (r) => `| ${r.map((c, j) => esc(c).padEnd(widths[j])).join(' | ')} |`;
  const mark = (w, j) => {
    const [from, to] = [/left|center/.test(align[j]) ? ':' : '-', /right|center/.test(align[j]) ? ':' : '-'];
    return from + '-'.repeat(w - 2) + to;
  };
  return [line(rows[0]), `| ${widths.map(mark).join(' | ')} |`, ...rows.slice(1).map(line)].join('\n');
}

/**
 * The text with a table from findTableAt written anew (`next`, or '' to take it out), and where that starts:
 * { content, at }. The table is looked up again, as the text can have changed while the dialog was open.
 */
export function replaceTable(md, table, next) {
  const same = md.startsWith(table.source, table.start) ? table.start : md.indexOf(table.source);
  const now = same >= 0 ? { start: same, end: same + table.source.length } : findTableAt(md, table.start);
  if (!now) return next ? insertTable(md, table.start, next) : { content: md, at: table.start };
  const after = md.slice(now.end);
  return { content: md.slice(0, now.start) + next + (next ? after : after.replace(/^\n+/, '')), at: now.start };
}

/** The text with a new table at the caret, set off by blank lines. */
export function insertTable(md, caret, next) {
  const before = md.slice(0, caret);
  const gap = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  return { content: `${before}${gap}${next}\n${md.slice(caret)}`, at: before.length + gap.length };
}
