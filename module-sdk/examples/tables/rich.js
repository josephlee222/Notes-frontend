import { el } from 'notes-kit';
import { marksIn } from './marks.js';

/** A cell's text as nodes, with its inline Markdown. */
export function rich(text) {
  const out = [];
  let from = 0;
  for (const m of marksIn(text)) {
    out.push(text.slice(from, m.index));
    from = m.index + m[0].length;
    const [, code, link, bold, struck, italic, sign] = m;
    if (code) out.push(el('code', null, code));
    else if (link != null) out.push(link);
    else if (bold) out.push(el('strong', null, bold));
    else if (struck) out.push(el('s', null, struck));
    else if (italic) out.push(el('em', null, italic));
    else if (sign) out.push(sign);
    else out.push(el('br'));
  }
  return [...out, text.slice(from)].filter((part) => part !== '');
}
