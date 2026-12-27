// Small helpers for building the pages, and the icons (Material Icons, Apache License 2.0). What a table says comes from a
// note, and notes may come from other people, so it only ever gets on the page as text nodes, never as HTML.

/** An element: h('button', { class: 'add', onclick, 'aria-label': '…' }, 'text', child). */
export function h(tag, props = {}, ...kids) {
  return build(document.createElement(tag), props, kids);
}
const NS = 'http://www.w3.org/2000/svg';
/** The same for a drawing: s('path', { d: '…', class: 'line' }). */
export function s(tag, props = {}, ...kids) {
  return build(document.createElementNS(NS, tag), props, kids);
}
function build(e, props, kids) {
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'style') for (const [name, value] of Object.entries(v)) e.style.setProperty(name, value);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k !== 'class' && k in e && typeof v !== 'string' && e.namespaceURI !== NS) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter((k) => k != null && k !== false));
  return e;
}

/** Put these nodes in a parent, leaving alone the ones that are there: no focus lost, no animation cut short. */
export function place(parent, nodes) {
  const want = nodes.filter(Boolean);
  const all = new Set(want);
  for (const n of [...parent.childNodes]) if (!all.has(n)) n.remove();
  // Around the one with the focus in it: moving that would take the focus away, and a phone's keyboard with it.
  const still = want.findIndex((n) => n.parentNode === parent && n.contains(document.activeElement));
  let at = parent.firstChild;
  const put = (n) => {
    if (n === at) at = at.nextSibling;
    else parent.insertBefore(n, at);
  };
  want.slice(0, Math.max(still, 0)).forEach(put);
  if (still >= 0) at = want[still].nextSibling;
  want.slice(still + 1).forEach(put);
}

const ICONS = {
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z',
  up: 'm4 12 1.41 1.41L11 7.83V20h2V7.83l5.58 5.59L20 12l-8-8z',
  down: 'm20 12-1.41-1.41L13 16.17V4h-2v12.17l-5.58-5.59L4 12l8 8z',
  left: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z',
  right: 'm12 4-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z',
  more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2m0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2',
  close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  undo: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8',
  delete: 'M16 9v10H8V9zm-1.5-6h-5l-1 1H5v2h14V4h-3.5zM18 7H6v12c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2z',
  rename: 'm14.06 9.02.92.92L5.92 19H5v-.92zM17.66 3c-.25 0-.51.1-.7.29l-1.83 1.83 3.75 3.75 1.83-1.83c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.2-.2-.45-.29-.71-.29m-3.6 3.19L3 17.25V21h3.75L17.81 9.94z',
  copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2m0 16H8V7h11z',
  tune: 'M3 17v2h6v-2zM3 5v2h10V5zm10 16v-2h8v-2h-8v-2h-2v6zM7 9v2H3v2h4v2h2V9zm14 4v-2H11v2zm-6-4h2V7h4V5h-4V3h-2z',
  table: 'M20 3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2m0 2v3H4V5zM4 19v-9h4v9zm6 0v-9h10v9z',
  chart: 'M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z',
  columns: 'M4 9h4v11H4zm12 4h4v7h-4zm-6-9h4v16h-4z',
  bars: 'M4 4h11v4H4zm0 6h16v4H4zm0 6h7v4H4z',
  line: 'm3.5 18.49 6-6.01 4 4L22 6.92l-1.41-1.41-7.09 7.97-4-4L2 16.99z',
  area: 'M3 13v7h18v-1.5l-9-7L8 17zm0-6 4 3 5-7 5 4h4v8.97l-9.4-7.31-3.98 5.48L3 10.44z',
  pie: 'M11 2v20c-5.07-.5-9-4.79-9-10s3.93-9.5 9-10m2.03 0v8.99H22c-.47-4.74-4.24-8.52-8.97-8.99m0 11.01V22c4.74-.47 8.5-4.25 8.97-8.99z',
  dots: 'M7 11.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5m4-8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5m5.6 10.6a3 3 0 1 0 0 6 3 3 0 0 0 0-6m2.9-7.1a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  calculate: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2m0 16H5V5h14zM6.25 7.72h5v1.5h-5zM13 15.75h5v1.5h-5zm0-2.5h5v1.5h-5zM8 18h1.5v-2h2v-1.5h-2v-2H8v2H6V16h2zm6.09-7.05 1.41-1.41 1.41 1.41 1.06-1.06-1.41-1.42 1.41-1.41L16.91 6 15.5 7.41 14.09 6l-1.06 1.06 1.41 1.41-1.41 1.42z',
  sum: 'M18 4H6v2l6.5 6L6 18v2h12v-3h-7l5-5-5-5h7z',
  before: 'M8 9h8v2H8zm0-4h12v2H4V5zM11 13h2v3h3v2h-3v3h-2v-3H8v-2h3z',
};
export function icon(name, cls = '') {
  return s('svg', { viewBox: '0 0 24 24', class: `icon ${cls}`.trim(), 'aria-hidden': 'true' }, s('path', { d: ICONS[name] }));
}

/** Whether a key press belongs to an input method (Japanese, Chinese): Enter picks a word there. Safari only says so by
 *  the key code. */
export const isComposing = (e) => e.isComposing || e.keyCode === 229;
export const isEnter = (e) => e.key === 'Enter' && !isComposing(e);
export const isEscape = (e) => e.key === 'Escape' && !isComposing(e);

export const reduced = () => getComputedStyle(document.documentElement).getPropertyValue('--notes-medium').trim() === '0ms';
const EASE = 'cubic-bezier(0.2, 0, 0, 1)';
/** Run a Web Animations animation unless the person prefers less motion; null then. */
export const animate = (node, frames, options) => (reduced() || !node.animate ? null : node.animate(frames, { duration: 250, easing: EASE, ...options }));

// The inline Markdown a cell may have: `code`, **bold**, *italic*, ~~struck~~, [link](…) and ![picture](…) as their words.
const INLINE = /`([^`]+)`|!?\[([^\]]*)\]\([^()\s]*\)|\*\*(?=\S)([^*]+)\*\*|~~([^~]+)~~|\*(?=[^\s*])([^*]+)\*|<br\s*\/?>/i;
/** A cell's text as nodes. */
export function rich(text) {
  const out = [];
  let rest = text.length > 2000 ? '' : text;
  for (let m; rest && (m = INLINE.exec(rest)); rest = rest.slice(m.index + m[0].length)) {
    if (m.index) out.push(rest.slice(0, m.index));
    const [, code, link, bold, struck, italic] = m;
    if (code) out.push(h('code', {}, code));
    else if (link != null) out.push(link);
    else if (bold) out.push(h('strong', {}, bold));
    else if (struck) out.push(h('s', {}, struck));
    else if (italic) out.push(h('em', {}, italic));
    else out.push(h('br'));
  }
  return [...out, text.length > 2000 ? text : rest].filter((part) => part !== '');
}

/** Put a text on the clipboard. (The page may not use navigator.clipboard, being a guest in the app's.) */
export function copyText(text) {
  let done = false;
  const put = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    e.clipboardData.setData('text/plain', text);
    done = true;
  };
  addEventListener('copy', put, true);
  try {
    document.execCommand('copy');
  } finally {
    removeEventListener('copy', put, true);
  }
  return done;
}
