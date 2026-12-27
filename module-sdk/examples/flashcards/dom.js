// Small helpers for the module's pages (icons: Material Icons, Apache License 2.0). Card text comes from notes, and notes
// may come from other people, so it only ever gets on the page as text nodes and the few elements made here, never as HTML.

import { GAP } from './cards.js';
import { readings } from './kana.js';

/** el('button', { class: 'x', onclick: fn, 'aria-label': '...' }, 'text', node, null) */
export function el(tag, props, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e[k] = v;
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...children.flat().filter((c) => c != null && c !== false));
  return e;
}

/** Put these nodes in a list, leaving alone the ones that are there: no focus lost, no animation cut short. */
export function place(parent, nodes) {
  const want = new Set(nodes);
  for (const n of [...parent.childNodes]) if (!want.has(n)) n.remove();
  let at = parent.firstChild;
  const put = (n) => {
    if (n === at) at = at.nextSibling;
    else parent.insertBefore(n, at);
  };
  // Around the one with the focus in it: moving that would take the focus away, and a phone's keyboard with it.
  const still = nodes.findIndex((n) => n.parentNode === parent && n.contains(document.activeElement));
  nodes.slice(0, Math.max(still, 0)).forEach(put);
  if (still >= 0) at = nodes[still].nextSibling;
  nodes.slice(still + 1).forEach(put);
}

// Material icons, 24 by 24.
const PATHS = {
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2Z',
  undo: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8Z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2Z',
  note: 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7ZM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7Z',
  play: 'M8 5v14l11-7L8 5Zm2 3.64L15.27 12 10 15.36V8.64Z',
  check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17Z',
  down: 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41Z',
  next: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  more: 'M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41Z',
  search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5Zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9Z',
  settings:
    'M3 17v2h6v-2H3ZM3 5v2h10V5H3Zm10 16v-2h8v-2h-8v-2h-2v6h2ZM7 9v2H3v2h4v2h2V9H7Zm14 4v-2H11v2h10Zm-6-4h2V7h4V5h-4V3h-2v6Z',
  stats: 'M5 9.2h3V19H5V9.2ZM10.6 5h2.8v14h-2.8V5Zm5.6 8H19v6h-2.8v-6Z',
  edit: 'm14.06 9.02.92.92L5.92 19H5v-.92l9.06-9.06M17.66 3c-.25 0-.51.1-.7.29l-1.83 1.83 3.75 3.75 1.83-1.83a1 1 0 0 0 0-1.41l-2.34-2.34a.98.98 0 0 0-.71-.29Zm-3.6 3.19L3 17.25V21h3.75L17.81 9.94l-3.75-3.75Z',
  delete: 'M16 9v10H8V9h8m-1.5-6h-5l-1 1H5v2h14V4h-3.5l-1-1ZM18 7H6v12c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7Z',
  aside: 'M9 16h2V8H9v8Zm3-14a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm1-4h2V8h-2v8Z',
  known: 'm18 7-1.41-1.41-6.34 6.34 1.41 1.41L18 7Zm4.24-1.41L11.66 16.17 7.48 12l-1.41 1.41L11.66 19l12-12-1.42-1.41ZM.41 13.41 6 19l1.41-1.41L1.83 12 .41 13.41Z',
  over: 'M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8Z',
  say: 'M3 9v6h4l5 5V4L7 9H3Zm7-.17v6.34L7.83 13H5v-2h2.83L10 8.83ZM16.5 12A4.5 4.5 0 0 0 14 7.97v8.05A4.47 4.47 0 0 0 16.5 12ZM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54Z',
  file: 'M14 2H6a2 2 0 0 0-2 2v16c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm4 18H6V4h7v5h5v11ZM8 15.01l1.41 1.41L11 14.84V19h2v-4.16l1.59 1.59L16 15.01 12.01 11 8 15.01Z',
  both: 'M6.99 11 3 15l3.99 4v-3H14v-2H6.99v-3ZM21 9l-3.99-4v3H10v2h7.01v3L21 9Z',
};
/** Menu items or buttons as the app bar wants them: with the outline of their icon instead of its name. */
export const outlined = (items) => items.filter(Boolean).map((i) => (i.icon ? { ...i, icon: PATHS[i.icon] } : i));
const SVG = 'http://www.w3.org/2000/svg';
export function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}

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

/** Whether a key press belongs to an input method (Japanese, Chinese, Korean), as in the app's keys.js. */
export const isComposing = (e) => e.isComposing || e.keyCode === 229;
export const isEnter = (e) => e.key === 'Enter' && !isComposing(e);
export const isEscape = (e) => e.key === 'Escape' && !isComposing(e);

/** Whether the person prefers less motion. */
export const reduced = () => getComputedStyle(document.documentElement).getPropertyValue('--notes-medium').trim() === '0ms';
/** Run a Web Animations animation unless they do; null then. */
export const animate = (node, frames, options) => (reduced() || !node.animate ? null : node.animate(frames, { duration: 250, easing: 'cubic-bezier(0.2, 0, 0, 1)', ...options }));
/** Let something move in, from the side it belongs to: 1 for further in, -1 for back. */
export const enter = (node, way = 0) => animate(node, [{ opacity: 0, transform: way ? `translateX(${way * 24}px)` : 'translateY(8px)' }, { opacity: 1, transform: 'none' }]);

/** A text area as tall as its text. */
export function grow(area) {
  const fit = () => {
    if (!area.isConnected) return; // (nothing to measure)
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight + 2}px`;
  };
  area.addEventListener('input', fit);
  requestAnimationFrame(fit);
  return area;
}

/** Draw at most once a frame, however often it is asked. Not between pressing a button and letting it go: drawing makes
 *  new buttons, and the press would be lost. */
export function oncePerFrame(fn) {
  let asked = 0;
  let held = 0;
  let waiting = false;
  const draw = () => {
    asked ||= requestAnimationFrame(() => {
      asked = 0;
      waiting = !!held;
      if (!held) fn();
    });
  };
  const letGo = () => {
    clearTimeout(held);
    held = 0;
    if (waiting) draw();
  };
  addEventListener(
    'pointerdown',
    (e) => {
      // (The end of a press doesn't always come, with a menu of the browser open for example.)
      if (e.button === 0 && e.target.closest?.('button')) held ||= setTimeout(letGo, 1500);
    },
    true,
  );
  addEventListener('pointerup', letGo, true);
  addEventListener('pointercancel', letGo, true);
  return draw;
}
