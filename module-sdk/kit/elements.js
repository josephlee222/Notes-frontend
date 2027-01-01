// Building a page by hand. Whatever a person wrote only ever gets on the page as text nodes, never as HTML: notes may come from
// other people.

const SVG = 'http://www.w3.org/2000/svg';

function build(node, props, children) {
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'style' && typeof v === 'object') for (const [name, value] of Object.entries(v)) node.style.setProperty(name, value);
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    // (What isn't text, like checked or value: as a property, where the element has one.)
    else if (typeof v !== 'string' && k in node && node.namespaceURI !== SVG) node[k] = v;
    else node.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : v);
  }
  node.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  // (Last, when a list has its options and a slider its limits. For a text area it is no attribute at all.)
  if (props?.value != null && props.value !== false && 'value' in node) node.value = props.value;
  return node;
}

/**
 * An element: el('button', { class: 'add', onclick: add, 'aria-label': t('Add'), disabled: full, style: { '--n': 3 } }, icon(ADD), 'text').
 * What is null or false is left out, among the children too; lists of children are fine.
 */
export const el = (tag, props, ...children) => build(document.createElement(tag), props, children);
/** The same for a drawing: svg('path', { d: 'M…', class: 'line' }). */
export const svg = (tag, props, ...children) => build(document.createElementNS(SVG, tag), props, children);

/** An icon from its outline, the `d` of an SVG path in a box of 24 by 24, as the app bar takes them too. All of Material's are there by
 *  name: import Add from 'notes-kit/icons/Add'. */
export const icon = (path, name = '') => svg('svg', { viewBox: '0 0 24 24', class: `icon ${name}`.trim(), 'aria-hidden': 'true' }, svg('path', { d: path }));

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

/** A text area as tall as its text, also when its width changes. Gives it back. After setting its value, call it once more: grow(area). */
export function grow(area) {
  if (growing.has(area)) {
    growing.get(area)();
    return area;
  }
  const fit = () => {
    if (!area.isConnected) return; // (nothing to measure)
    // (With as much room under it meanwhile as it had: the page would be shorter for a moment, and jump.)
    const { marginBottom } = area.style;
    area.style.marginBottom = `${area.offsetHeight}px`;
    area.style.height = 'auto';
    // (With its border, if it has one.)
    area.style.height = `${area.scrollHeight + area.offsetHeight - area.clientHeight}px`;
    area.style.marginBottom = marginBottom;
  };
  growing.set(area, fit);
  area.addEventListener('input', fit);
  // (It tells of the first width, too, when the area is on the page.)
  let width = 0;
  new ResizeObserver(() => width !== (width = area.clientWidth) && fit()).observe(area);
  return area;
}
const growing = new WeakMap();

/**
 * A function that draws at most once a frame, however often it is called. hold: not between pressing a button and letting it
 * go, for a page that makes its buttons anew when it is drawn: the press would be lost.
 */
export function oncePerFrame(draw, { hold = false } = {}) {
  let asked = 0;
  let held = 0;
  let waiting = false;
  const ask = () => {
    asked ||= requestAnimationFrame(() => {
      asked = 0;
      waiting = !!held;
      if (!held) draw();
    });
  };
  if (!hold) return ask;
  const letGo = () => {
    clearTimeout(held);
    held = 0;
    if (waiting) ask();
  };
  // (The end of a press doesn't always come, with a menu of the browser open for example.)
  addEventListener('pointerdown', (e) => e.button === 0 && e.target.closest?.('button') && (held ||= setTimeout(letGo, 1500)), true);
  addEventListener('pointerup', letGo, true);
  addEventListener('pointercancel', letGo, true);
  return ask;
}

/** Make a part again only when what it shows changed: refill(node, `${card.done} ${card.text}`, () => [icon(DONE), card.text]). Gives whether it did. */
export function refill(node, key, make) {
  if (filled.get(node) === key) return false;
  filled.set(node, key);
  node.replaceChildren(...[make()].flat(Infinity).filter((n) => n != null && n !== false));
  return true;
}
const filled = new WeakMap();

/**
 * Draw what is in `root` anew without losing the focus: it goes to the element with the same data-key again. fallback(key): where to when that is gone.
 */
export function keepFocus(root, draw, fallback) {
  const was = root.contains(document.activeElement) && document.activeElement;
  const key = was && was.closest('[data-key]')?.dataset.key;
  draw();
  if (!was || (document.activeElement && document.activeElement !== document.body)) return; // (it kept it, or the drawing gave it to something)
  // (What only went to another place lost it, too.)
  const now = (was.isConnected && was) || (key != null && root.querySelector(`[data-key="${CSS.escape(key)}"]`)) || fallback?.(key);
  now?.focus({ preventScroll: true });
}

/** Give the focus back to what had it, or to the one with the same data-key when the page was drawn anew since. */
export function giveBack(before) {
  const key = before?.dataset?.key;
  const now = before?.isConnected || !key ? before : document.querySelector(`[data-key="${CSS.escape(key)}"]`);
  now?.focus?.({ preventScroll: true });
}

/** Where what floats over the page goes: into the dialog that is open, if there is one. What is beside that can't be seen well, pressed or read out. */
export const topmost = () => [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;

// (Hidden here and not in kit.css, which pages with React don't have.)
const UNSEEN = { position: 'absolute', width: '1px', height: '1px', margin: '-1px', overflow: 'hidden', 'clip-path': 'inset(50%)', 'white-space': 'nowrap' };
let line = null;
let saying = 0;
/** Tell a screen reader what happened, where nothing else on the page would. after: once so many ms went by with nothing else to tell. */
export function say(text, after = 0) {
  clearTimeout(saying);
  let wait = after;
  // (A dialog of MUI keeps what was there before it from screen readers, also for a moment after it was closed. What comes after that they hear.)
  const where = topmost();
  if (line?.parentNode !== where || line.getAttribute('aria-hidden')) {
    line?.remove();
    line = el('div', { role: 'status', style: UNSEEN });
    where.append(line);
    wait = Math.max(after, 100); // (it has to be there before there is something in it)
  }
  line.textContent = ''; // (the same words twice are news too)
  saying = setTimeout(() => {
    line.textContent = text;
    saying = setTimeout(() => (line.textContent = ''), 10_000); // (or whoever reads on from there would find old news)
  }, wait || 20);
}

/** Put a text on the clipboard, right after a click or a key press. Gives whether that worked. (navigator.clipboard isn't for a
 *  page that is a guest in the app's.) */
export function copyText(text) {
  let done = false;
  const put = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    e.clipboardData.setData('text/plain', text);
    done = true;
  };
  // (Safari doesn't even ask for it while the caret is in a field with nothing selected, unless someone stands up before.)
  const ready = (e) => e.preventDefault();
  addEventListener('copy', put, true);
  addEventListener('beforecopy', ready, true);
  try {
    document.execCommand('copy');
  } finally {
    removeEventListener('copy', put, true);
    removeEventListener('beforecopy', ready, true);
  }
  return done;
}
