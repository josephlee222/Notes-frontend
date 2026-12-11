import { API_BASE } from './config';
import { onSignOut } from './session';

// Images uploaded to our own server can be fetched resized: ?w=320 (thumbnails) or ?w=960
// (inline). The server falls back to the original when resizing wouldn't help. External images,
// audio and URLs that already carry a query are left alone.
const AUDIO_RE = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const OURS = new RegExp(`^(?:${esc(API_BASE)}|https://notes-api\\.cat2\\.link)?/uploads/[0-9a-fA-F-]{36}\\.[a-z0-9]{2,5}$`);

export const isOwnUpload = (src) => !!src && OURS.test(src) && !AUDIO_RE.test(src);
export const sized = (src, w) => (isOwnUpload(src) ? `${src}?w=${w}` : src);

// ---- Picture sizes ----
// A picture keeps its space before it loads, so nothing below it jumps as it arrives. Sizes come from
// the server (note.image_sizes, keyed by upload filename, measured at upload) and, for anything else
// (outside images, notes saved before sizes existed, a picture just inserted), from what this device saw
// the last time the picture loaded. Sizes are [width, height] in pixels, as displayed. A size learned
// from a resized copy (?w=320 that came back 320 wide) only tells the shape, so it is kept as
// [w, h, 1]: "at least this big".

const SIZES_KEY = 'notes.imageSizes';
const MAX_LEARNED = 500;
let learned = null; // Map key -> [w, h], oldest first
let saveTimer = 0;

// Own uploads are keyed by filename (any ?w= variant or API origin is the same picture), others by URL.
const keyOf = (src) => (isOwnUpload(src.split('?')[0]) ? src.split('?')[0].split('/').pop() : src);

function learnedSizes() {
  if (!learned) {
    try {
      learned = new Map(JSON.parse(localStorage.getItem(SIZES_KEY) || '[]'));
    } catch {
      learned = new Map();
    }
  }
  return learned;
}

/** [width, height(, 1 if only the shape is known)] of the picture at src: from the note's server sizes,
 * else from this device. null if unknown. */
export function imageSize(src, serverSizes) {
  if (!src) return null;
  const key = keyOf(src);
  const s = serverSizes?.[key] || learnedSizes().get(key);
  return s && s[0] > 0 && s[1] > 0 ? s : null;
}

/** Remember a picture's size for next time: from an upload's answer, or once it loaded (loadedFrom:
 * the URL that was shown, so a resized copy only records the shape). */
export function rememberSize(src, w, h, loadedFrom = src) {
  if (!src || !(w > 0 && h > 0)) return;
  const asked = Number(/[?&]w=(\d+)/.exec(loadedFrom || '')?.[1]);
  const shapeOnly = !!asked && isOwnUpload(src.split('?')[0]) && w >= asked;
  const map = learnedSizes();
  const key = keyOf(src);
  const had = map.get(key);
  if (had) {
    if (shapeOnly && (!had[2] || had[0] >= w)) return; // never trade a known size for a rougher one
    if (!shapeOnly && !had[2] && had[0] === w && had[1] === h) return;
  }
  map.delete(key);
  map.set(key, shapeOnly ? [w, h, 1] : [w, h]);
  while (map.size > MAX_LEARNED) map.delete(map.keys().next().value);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(SIZES_KEY, JSON.stringify([...map]));
    } catch {
      /* storage full: sizes are only a nicety */
    }
  }, 1000);
}

onSignOut('imageSizes', () => {
  clearTimeout(saveTimer);
  learned = null;
  localStorage.removeItem(SIZES_KEY);
});
