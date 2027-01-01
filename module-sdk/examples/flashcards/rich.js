// Card text as nodes. It comes from notes, and notes may come from other people, so it only ever gets on the page as text nodes and the few
// elements made here, never as HTML.
import { el } from 'notes-kit';
import { GAP } from './cards.js';
import { readings } from './kana.js';

// The inline Markdown a card may use: `code`, ![picture](https://...), [link](...) (its words), **bold**, *italic*, _italic_,
// ~~struck~~ and line breaks.
const INLINE =
  /(`+)([^`](?:.*?[^`])?)\1(?!`)|!\[([^\]]*)\]\((https:\/\/[^\s()<>]+)(?:\s+"[^"]*")?\)|\[([^\]]+)\]\([^()\s]*(?:\s+"[^"]*")?\)|(\*\*|__)(?=\S)(.+?)\6|~~(.+?)~~|\*(?=[^\s*])([^*]*[^\s*])\*|\b_(?=\S)([^_]*[^\s_])_\b|(<br\s*\/?>|\n)/;

// Longer texts stay as they are: on a line made for it, looking for all of the above could take seconds.
const MOST = 5_000;

/** A word with its reading above it. */
const ruby = ({ word, reading }) => el('ruby', null, word, el('rp', null, '('), el('rt', null, reading), el('rp', null, ')'));
const words = (text) => readings(text).map((part) => (part.word ? ruby(part) : part));

/** Card text as nodes. */
export function rich(text) {
  if (text.length > MOST) return [text];
  const out = [];
  let rest = text;
  for (let m; (m = INLINE.exec(rest)); rest = rest.slice(m.index + m[0].length)) {
    if (m.index) out.push(...words(rest.slice(0, m.index)));
    const [, , code, alt, src, link, , bold, struck, star, under] = m;
    if (code) out.push(el('code', null, code));
    // (Notes may let a module show only pictures uploaded to it: any other leaves its words, or its address.)
    else if (src) out.push(el('img', { alt, referrerpolicy: 'no-referrer', decoding: 'async', draggable: 'false', onerror: (e) => e.target.replaceWith(alt || src), src }));
    else if (link) out.push(...rich(link));
    else if (bold) out.push(el('strong', null, rich(bold)));
    else if (struck) out.push(el('s', null, rich(struck)));
    else if (star || under) out.push(el('em', null, rich(star || under)));
    else out.push(el('br'));
  }
  if (rest) out.push(...words(rest));
  return out;
}

const GAPS = new RegExp(`(${GAP.source}|\\{\\{(?:\\|[^{}]*)?\\}\\})`, 'g');
/** A sentence with gaps as nodes: {{}} is one to fill in, with its hint if it has one, and {{words}} what belongs there. */
export function gapped(text) {
  const out = [];
  let at = 0;
  for (const m of text.length > MOST ? [] : text.matchAll(GAPS)) {
    if (m.index > at) out.push(...rich(text.slice(at, m.index)));
    const hint = /^\{\{\|(.*)\}\}$/.exec(m[0])?.[1].trim();
    out.push(m[2] ? el('mark', null, rich(m[2].trim())) : el('span', { class: `gap${!hint ? ' empty' : hint.length < 15 ? ' short' : ''}` }, hint || '…'));
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(...rich(text.slice(at)));
  return out;
}
