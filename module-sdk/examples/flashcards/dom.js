// Small helpers for the module's pages. Card text comes from notes, and notes may come from other people, so it only
// ever gets on the page as text nodes and the few elements made here, never as HTML.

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

// Material icons, 24 by 24.
const PATHS = {
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2Z',
  undo: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8Z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2Z',
  note: 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7ZM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7Z',
  play: 'M8 5v14l11-7L8 5Zm2 3.64L15.27 12 10 15.36V8.64Z',
  check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17Z',
  down: 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41Z',
  both: 'M6.99 11 3 15l3.99 4v-3H14v-2H6.99v-3ZM21 9l-3.99-4v3H10v2h7.01v3L21 9Z',
};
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

/** Card text as nodes. */
export function rich(text) {
  if (text.length > MOST) return [text];
  const out = [];
  let rest = text;
  for (let m; (m = INLINE.exec(rest)); rest = rest.slice(m.index + m[0].length)) {
    if (m.index) out.push(rest.slice(0, m.index));
    const [, , code, alt, src, link, , bold, struck, star, under] = m;
    if (code) out.push(el('code', null, code));
    else if (src) {
      // Notes lets a module show only the pictures uploaded to it: one from another website leaves its words, or its address.
      const instead = (e) => e.target.replaceWith(alt || src);
      out.push(el('img', { alt, referrerpolicy: 'no-referrer', decoding: 'async', draggable: 'false', onerror: instead, src }));
    }
    else if (link) out.push(...rich(link));
    else if (bold) out.push(el('strong', null, rich(bold)));
    else if (struck) out.push(el('s', null, rich(struck)));
    else if (star || under) out.push(el('em', null, rich(star || under)));
    else out.push(el('br'));
  }
  if (rest) out.push(rest);
  return out;
}

/** Whether a key press belongs to an input method (Japanese, Chinese, Korean), as in the app's keys.js. */
export const isComposing = (e) => e.isComposing || e.keyCode === 229;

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
