import { attachmentsIn } from './attachments';
import { imageSize } from '../media';
import { getPref } from '../prefs';
import { hasCjk } from '../cjk';
import { language } from '../i18n';
import { plainNote } from '../markdown/plain';
import { previewLines } from '../preview';

// What a note card shows, worked out from the note's data alone (no React): the preview lines and
// picture, the search haystack, and a height estimate for Masonry.

// While searching, start the preview a line before the first line that matches.
export function matchLines(lines, q) {
  if (!q) return lines;
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const i = lines.findIndex((l) => terms.some((t) => l.text?.toLowerCase().includes(t) || l.due?.includes(t)));
  const from = i > 1 ? i - 1 : 0;
  return lines.slice(from, from + 8).filter((l, k, a) => !(l.type === 'gap' && (k === 0 || k === a.length - 1)));
}

// When searching, show the part of the line around the first match. Chinese and Japanese characters are
// twice as wide, so half as many fit before it.
export function snippet(text, q) {
  if (!q) return text;
  const first = q.split(/\s+/).filter(Boolean)[0];
  const i = first ? text.toLowerCase().indexOf(first.toLowerCase()) : -1;
  const before = hasCjk(text) ? 20 : 40;
  return i > before * 1.5 ? '…' + text.slice(i - before) : text;
}

export function firstImage(md) {
  const re = /!\[[^\]]*]\(([^)\s]+)/g;
  let m;
  while ((m = re.exec(md || ''))) if (!/\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i.test(m[1])) return m[1];
  return null;
}

// The lowercase text search looks through, built once per version of a note: what people read, and the Markdown
// (so the addresses behind links are found too).
const haystacks = new WeakMap();
export function searchText(n) {
  let h = haystacks.get(n);
  if (h == null) {
    const text = n.locked ? '' : `${n.content}\n${plainNote(n.content)}\n${n.ocr_text || ''}`;
    h = `${n.title}\n${(n.tags || []).join(' ')}\n${text}`.toLowerCase();
    haystacks.set(n, h);
  }
  return h;
}

// What a card shows from a note's text, worked out once per version of the note (notes are replaced,
// never changed in place, so the note object itself is the key) and language ("Voice note" in the lines).
const parsed = new WeakMap();
export function cardParts(note, q, tickedToBottom) {
  if (note.locked) return { img: null, lines: [], files: 0 };
  let p = parsed.get(note);
  if (!p || p.ticked !== tickedToBottom || p.lang !== language()) {
    p = { ticked: tickedToBottom, lang: language(), img: firstImage(note.content), files: attachmentsIn(note.content).length, short: null, long: null };
    parsed.set(note, p);
  }
  // Searching shows lines near the first match, so it needs more of the note.
  const key = q ? 'long' : 'short';
  p[key] ||= previewLines(note.content, q ? 40 : 8, tickedToBottom);
  return { img: p.img, files: p.files, lines: matchLines(p[key], q) };
}

// A card's likely height in px, from its data only (Masonry places cards with it before they're drawn).
// A picture counts by its shape, at a typical column width.
const estimates = new WeakMap();
export function estimateCard(note) {
  let h = estimates.get(note);
  if (h == null) estimates.set(note, (h = measureCard(note)));
  return h;
}
function measureCard(note) {
  const { img, lines, files } = cardParts(note, '', getPref('tickedToBottom'));
  let h = 32 + (note.title ? 26 : 0) + lines.length * 21;
  if (img) {
    const size = imageSize(img, note.image_sizes);
    h += size ? Math.min(400, (220 * size[1]) / size[0]) : 160;
  }
  if ((note.tags || []).length || note.reminder_at || files) h += 30;
  return h;
}
