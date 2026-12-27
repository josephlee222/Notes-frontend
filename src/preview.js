import { parseDue } from './due';
import { t } from './i18n';
import { frontMatter } from './markdown/frontMatter';
import { inlinePlain } from './markdown/plain';

export { inlinePlain };

const TASK = /^\s*(?:[-*+]|\d+[.)])\s+\[( |x|X)\](?:\s+(.*))?$/;
const RULE = /^\s*([*_-])(?:\s*\1){2,}$/;

// Turns a note's Markdown into a few short lines for a card preview, keeping its shape: line breaks, one checklist
// item per line with its due date apart, headings; tables and code blocks are left out.
export function previewLines(md, max = 8, tickedLast = false) {
  // A pure checklist with "ticked items to the bottom" on lists unticked items first.
  if (tickedLast && max < Infinity) {
    const all = previewLines(md, Infinity);
    if (all.length && all.every((l) => l.type === 'task')) return [...all.filter((l) => !l.checked), ...all.filter((l) => l.checked)].slice(0, max);
  }
  const out = [];
  let offset = frontMatter(md || '').length; // (settings, not text)
  const lines = (md || '').slice(offset).split('\n');
  let fence = null;
  let maths = false;
  for (const raw of lines) {
    const start = offset;
    offset += raw.length + 1;
    if (out.length >= max) break;
    const line = raw.replace(/^\s*(?:>\s?)+/, '').trimEnd(); // (a quote reads like the rest)
    const f = !maths && /^\s*(```|~~~)\s*(\w*)/.exec(line);
    if (f) {
      if (fence) fence = null;
      else {
        fence = f[2] || 'code';
        if (fence === 'mermaid') out.push({ type: 'text', text: `📊 ${t('Diagram')}` });
      }
      continue;
    }
    if (fence) continue;
    if (/^\s*\$\$$/.test(line)) {
      maths = !maths;
      continue;
    }
    if (/^\s*\|/.test(line) || (/^\s*:?-{3,}/.test(line) && line.includes('|'))) continue;
    if (!line.trim() || (!maths && RULE.test(line))) {
      if (out.length && out[out.length - 1].type !== 'gap') out.push({ type: 'gap' });
      continue;
    }
    let m = TASK.exec(line);
    if (m) {
      const { due, text } = parseDue(m[2] || '');
      out.push({ type: 'task', checked: m[1] !== ' ', text: inlinePlain(text), due, offset: start });
      continue;
    }
    m = /^(#{1,6})\s+(.*)$/.exec(line);
    if (m) {
      out.push({ type: 'heading', text: inlinePlain(m[2]) });
      continue;
    }
    m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (m) {
      const text = inlinePlain(m[3]);
      if (text) out.push({ type: 'bullet', marker: /\d/.test(m[2]) ? m[2] : '•', text, indent: m[1].length >= 2 });
      continue;
    }
    const text = maths ? line.trim() : inlinePlain(line);
    if (text) out.push({ type: 'text', text });
  }
  while (out.length && out[out.length - 1].type === 'gap') out.pop();
  return out;
}

/** How a note begins, on one line. */
export const oneLine = (md) =>
  previewLines(md)
    .map((l) => l.text)
    .filter(Boolean)
    .join(' · ');
