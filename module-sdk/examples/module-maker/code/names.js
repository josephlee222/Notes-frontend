// What names there are in code: those of the guide (all that kit.js has), and those of the browser. The guide's data is large, so it is fetched when it is needed.
import { functionsIn } from '../model/logic.js';

const NAME = /^[\p{L}_$][\p{L}\p{Nd}_$]*$/u;
const INDEX = new WeakMap();

/**
 * The guide by name. guide: what guide/data/index.js has, { ENTRIES }. Gives
 *   entries   Map of id -> entry
 *   tops      Map of name -> its entry or null: what can be imported from kit.js
 *   members   Map of 'notes' or 'part()' -> [{ name, entry }]: what stands after the dot; with () behind a call
 */
export function indexOf(guide) {
  if (!guide?.ENTRIES) return null;
  let index = INDEX.get(guide.ENTRIES);
  if (index) return index;
  const entries = new Map(guide.ENTRIES.map((entry) => [entry.id, entry]));
  const tops = new Map();
  const members = new Map();
  for (const entry of guide.ENTRIES) {
    if (!['method', 'value', 'command'].includes(entry.kind)) continue;
    const [top, member, ...rest] = entry.id.split('.');
    if (!NAME.test(top) || entry.onlySums) continue;
    if (member == null) tops.set(top, entry);
    else if (!tops.has(top)) tops.set(top, entries.get(top) || null);
    if (!member || rest.length || !NAME.test(member)) continue;
    const key = new RegExp(`^(?:await\\s+)?${top.replace(/\$/g, '\\$')}\\s*\\(`).test(entry.code || '') ? `${top}()` : top;
    if (!members.has(key)) members.set(key, []);
    members.get(key).push({ name: member, entry });
  }
  index = { entries, tops, members };
  INDEX.set(guide.ENTRIES, index);
  return index;
}

/** The functions that the module's own files give to others: Map of name -> './shared.js'. */
export function ownFunctions(project, name) {
  const all = new Map();
  const files = Object.entries(project.files).filter(([file]) => file.endsWith('.js'));
  for (const [file, code] of files) if (file !== name) functionsIn(code).forEach((one) => all.set(one, `./${file}`));
  if (name !== 'shared' && project.logic.shared?.use === 'code') functionsIn(project.logic.shared.text).forEach((one) => all.set(one, './shared.js'));
  return all;
}

let loading = null;
/** The guide's data: { CHAPTERS, ENTRIES, entryOf, index }, once it is there. */
export const loadGuide = () =>
  (loading ||= import('../guide/data/index.js').then(
    (guide) => ({ ...guide, index: indexOf(guide) }),
    (error) => {
      loading = null; // (it is tried again the next time)
      throw error;
    },
  ));

// Names that are there in every browser. (In one, it is asked itself, too.)
const GLOBALS = new Set(
  `Array ArrayBuffer BigInt Blob Boolean CSS CustomEvent DOMParser DOMRect DataView Date DocumentFragment Element Error EvalError Event EventTarget File FileReader Float32Array Float64Array FormData
  Function HTMLElement Headers Image ImageData Infinity Int16Array Int32Array Int8Array IntersectionObserver Intl Iterator JSON KeyboardEvent Map Math MouseEvent MutationObserver NaN Node Number Object Path2D
  PointerEvent Promise Proxy RangeError ReferenceError Reflect RegExp Request ResizeObserver Response Set String Symbol SyntaxError TextDecoder TextEncoder TypeError URIError URL URLSearchParams Uint16Array
  Uint32Array Uint8Array Uint8ClampedArray WeakMap WeakRef WeakSet WebAssembly WebSocket Worker XMLHttpRequest XMLSerializer AbortController AudioContext Audio BroadcastChannel Notification Option
  OffscreenCanvas SharedArrayBuffer SVGElement addEventListener alert arguments atob btoa cancelAnimationFrame cancelIdleCallback clearInterval clearTimeout close confirm console createImageBitmap crypto
  customElements decodeURI decodeURIComponent devicePixelRatio dispatchEvent document encodeURI encodeURIComponent escape eval event fetch focus frames getComputedStyle getSelection globalThis history indexedDB
  innerHeight innerWidth isFinite isNaN isSecureContext localStorage location matchMedia name navigator open origin parent parseFloat parseInt performance postMessage print prompt queueMicrotask
  removeEventListener reportError requestAnimationFrame requestIdleCallback screen scroll scrollBy scrollTo self sessionStorage setInterval setTimeout stop structuredClone top undefined unescape visualViewport window`.split(/\s+/),
);
/** ours: kit.js has one of this name, too. Then only what is there in every browser counts, and not what a new one has as well: Chrome has a `when`. */
export const isGlobal = (name, ours = false) => GLOBALS.has(name) || (!ours && typeof document !== 'undefined' && name in globalThis);

/** How many letters have to change to get from one word to the other; two that changed places count as one. */
function distance(a, b) {
  let [older, old] = [null, Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(old[j] + 1, row[j - 1] + 1, old[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (older && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], older[j - 2] + 1);
    }
    [older, old] = [old, row];
  }
  return old[b.length];
}
/** The name that was probably meant, or undefined. */
export function nearest(name, names) {
  const word = name.toLowerCase();
  let best;
  let least = Math.max(1, Math.floor(name.length / 3)) + 0.5;
  for (const one of names) {
    // (Of two letters, anything is near.)
    if (name.length < 3 && !one.toLowerCase().startsWith(word)) continue;
    if (Math.abs(one.length - name.length) >= least) continue;
    const far = distance(word, one.toLowerCase());
    if (far < least) [best, least] = [one, far];
  }
  return best;
}
