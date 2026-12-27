// Small helpers for the page. What a person wrote only ever gets on it as text nodes and in fields, never as HTML; pictures
// are drawn by the module itself (picture()). Icons: Material Icons, Apache License 2.0.

/** el('button', { class: 'x', onclick: fn, 'aria-label': '...' }, 'text', node, null) */
export function el(tag, props, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') for (const [name, value] of Object.entries(v)) e.style.setProperty(name, value);
    else if (k.startsWith('on')) e[k] = v;
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...children.flat().filter((c) => c != null && c !== false));
  return e;
}

const SVG = 'http://www.w3.org/2000/svg';
/** An SVG picture from its box { x, y, width, height } and what is in it, as text that this module made. */
export function picture({ x = 0, y = 0, width, height }, inner, name = '') {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);
  if (name) svg.setAttribute('class', name);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = inner;
  return svg;
}

export const ICONS = {
  before: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  after: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  today: 'M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2m0 16H5V9h14zm0-12H5V5h14zM7 11h5v5H7z',
  year: 'M3 3v8h8V3zm6 6H5V5h4zm-6 4v8h8v-8zm6 6H5v-4h4zm4-16v8h8V3zm6 6h-4V5h4zm-6 4v8h8v-8zm6 6h-4v-4h4z',
  delete: 'M16 9v10H8V9h8m-1.5-6h-5l-1 1H5v2h14V4h-3.5l-1-1ZM18 7H6v12c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7Z',
};
export const icon = (name) => picture({ width: 24, height: 24 }, `<path d="${ICONS[name]}"/>`, 'icon');

/** Whether the person prefers less motion. */
export const reduced = () => getComputedStyle(document.documentElement).getPropertyValue('--notes-medium').trim() === '0ms';
/** Run a Web Animations animation unless they do. Resolves when it is over, at once without one. */
export function animate(node, frames, options) {
  if (reduced() || !node.animate) return Promise.resolve();
  return node.animate(frames, { duration: 250, easing: 'cubic-bezier(0.2, 0, 0, 1)', ...options }).finished.catch(() => {});
}
/** Something new comes in, a little from below. */
export const rise = (node, delay = 0) => animate(node, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { delay, fill: 'backwards' });

/** Put these nodes in a parent, leaving alone the ones that are there: no focus lost, no animation cut short. */
export function place(parent, nodes) {
  const want = nodes.filter(Boolean);
  const keep = new Set(want);
  for (const n of [...parent.childNodes]) if (!keep.has(n)) n.remove();
  want.forEach((n, i) => {
    if (parent.childNodes[i] !== n) parent.insertBefore(n, parent.childNodes[i] || null);
  });
}

/** Draw at most once a frame, however often it is asked. */
export function oncePerFrame(fn) {
  let asked = false;
  return () => {
    if (asked) return;
    asked = true;
    requestAnimationFrame(() => {
      asked = false;
      fn();
    });
  };
}

/** Tell a screen reader what happened, where nothing else on the page would. */
export function say(text) {
  const line = document.getElementById('say');
  line.textContent = '';
  requestAnimationFrame(() => (line.textContent = text)); // (the same words twice are news too)
}

/** Whether a key press belongs to an input method (Japanese, Chinese, Korean). */
export const isComposing = (e) => e.isComposing || e.keyCode === 229;
