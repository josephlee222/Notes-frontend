// The checklist items in a note's text ("- [ ] Book a room 📅 2026-12-30"), read and changed the way the app does.
const ITEM = /^(\s*(?:>\s*)*)([-*+]|\d+[.)])(\s+)\[( |x|X)\](\s+|$)(.*?)\r?$/;
const FENCE = /^\s*(?:>\s*)*(```|~~~)/;
const DUE = /\s*(?:📅\s*|\bdue:\s*)(\d{4}-\d{2}-\d{2})\b/;

/** Text and its date: { text, due } */
export function splitDue(text) {
  const m = DUE.exec(text);
  return m ? { due: m[1], text: (text.slice(0, m.index) + text.slice(m.index + m[0].length)).trim() } : { due: null, text: text.trim() };
}

/** [{ line, raw, depth, done, text, due }], without the ones in code blocks and empty ones. */
export function itemsIn(content) {
  const out = [];
  let fence = false;
  (content || '').split('\n').forEach((raw, line) => {
    if (FENCE.test(raw)) fence = !fence;
    const m = !fence && ITEM.exec(raw);
    if (!m) return;
    const { due, text } = splitDue(m[6]);
    if (text || due) out.push({ line, raw, depth: Math.min(Math.floor(m[1].replace(/\t/g, '  ').length / 2), 4), done: m[4] !== ' ', text, due });
  });
  return out;
}

/** The text with an item ticked or unticked. The note may have changed since it was read: the item is looked for by
 *  what its line says, nearest to where it was. Null when it is gone. */
export function tick(content, item, done) {
  const same = itemsIn(content).filter((i) => i.raw === item.raw);
  if (!same.length) return null;
  const { line } = same.reduce((a, b) => (Math.abs(b.line - item.line) < Math.abs(a.line - item.line) ? b : a));
  const lines = content.split('\n');
  lines[line] = lines[line].replace(/\[( |x|X)\]/, done ? '[x]' : '[ ]');
  return lines.join('\n');
}

const QUOTE = /^(?:\s*>)*/;
const indent = (line) => /^\s*/.exec(line.replace(QUOTE, '').replace(/\t/g, '    '))[0].length;
const blank = (line) => !line.replace(QUOTE, '').trim();
const starts = /^\s*(?:>|#{1,6}\s|(?:[-*+]|\d+[.)])\s|```|~~~|(?:[-*_]\s*){3,}$)/; // what isn't the end of a paragraph

/** The line after a list item with all that belongs to it: wrapped text, and what is indented under it. */
function endOf(lines, line) {
  const depth = indent(lines[line]);
  let end = line + 1;
  while (end < lines.length && !blank(lines[end]) && (indent(lines[end]) > depth || !starts.test(lines[end]))) end++;
  for (let i = end; i < lines.length; i++) {
    if (blank(lines[i])) continue;
    if (indent(lines[i]) <= depth) break;
    end = i + 1;
  }
  return end;
}

/** The text with a new item after the last one, or at the end when there is none yet. */
export function append(content, text) {
  const item = `[ ] ${text.replace(/\s+/g, ' ').trim()}`;
  const last = itemsIn(content).at(-1);
  if (last) {
    const lines = content.split('\n');
    const m = ITEM.exec(last.raw);
    const n = parseInt(m[2], 10);
    lines.splice(endOf(lines, last.line), 0, `${m[1]}${Number.isNaN(n) ? m[2] : n + 1 + m[2].slice(-1)} ${item}`);
    return lines.join('\n');
  }
  const body = (content || '').trimEnd();
  return `${body}${body ? '\n\n' : ''}- ${item}\n`;
}

// Plain words from a line of Markdown, for showing.
export const plain = (s) =>
  s
    .replace(/!\[[^\]]*]\([^)]*\)/g, '')
    .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|~~|`)/g, '')
    .trim();
