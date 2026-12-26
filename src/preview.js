import { t } from './i18n';

// Turns a note's Markdown into a few short lines for a card preview, keeping its shape:
// line breaks, one checklist item per line, headings; tables and code blocks are left out.
const AUDIO = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;

export function inlinePlain(s) {
  return s
    .replace(/!\[[^\]]*]\(([^)]*)\)/g, (_, u) => (AUDIO.test(u) ? `🎤 ${t('Voice note')} ` : ''))
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/(?:(^|\W)\*|(^|[^\p{L}\w])_)([^*_]+)(?:\*|_(?!\p{L}))(?=\W|$)/gu, '$1$2$3')
    .replace(/\$\$?/g, '')
    .trim();
}

export function previewLines(md, max = 8, tickedLast = false) {
  // A pure checklist with "ticked items to the bottom" on lists unticked items first.
  if (tickedLast && max < Infinity) {
    const all = previewLines(md, Infinity);
    if (all.length && all.every((l) => l.type === 'task')) return [...all.filter((l) => !l.checked), ...all.filter((l) => l.checked)].slice(0, max);
  }
  const out = [];
  const lines = (md || '').split('\n');
  let offset = 0;
  let fence = null;
  for (const raw of lines) {
    const start = offset;
    offset += raw.length + 1;
    if (out.length >= max) break;
    const line = raw.trimEnd();
    const f = /^\s*(```|~~~)\s*(\w*)/.exec(line);
    if (f) {
      if (fence) fence = null;
      else {
        fence = f[2] || 'code';
        if (fence === 'mermaid') out.push({ type: 'text', text: `📊 ${t('Diagram')}` });
      }
      continue;
    }
    if (fence) continue;
    if (/^\s*\|/.test(line) || /^\s*:?-{3,}/.test(line) && line.includes('|')) continue;
    if (!line.trim()) {
      if (out.length && out[out.length - 1].type !== 'gap') out.push({ type: 'gap' });
      continue;
    }
    let m = /^\s*[-*+]\s+\[( |x|X)\]\s*(.*)$/.exec(line);
    if (m) {
      out.push({ type: 'task', checked: m[1] !== ' ', text: inlinePlain(m[2]), offset: start });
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
    const text = inlinePlain(line.replace(/^\s*>\s?/, ''));
    if (text) out.push({ type: 'text', text });
  }
  while (out.length && out[out.length - 1].type === 'gap') out.pop();
  return out;
}
