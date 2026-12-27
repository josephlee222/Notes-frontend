import { attachmentsIn } from './attachments';
import { imageSize } from '../media';
import { getPref } from '../prefs';
import { hasCjk } from '../cjk';
import { findIn, fold, searchTerms } from '../fold';
import { language } from '../i18n';
import { plainNote } from '../markdown/plain';
import { previewLines } from '../preview';

// What a note card shows, worked out from the note's data alone (no React): the preview lines and
// picture, the search haystack, and a height estimate for Masonry.

// While searching, start the preview a line before the first line that matches.
export function matchLines(lines, q) {
  if (!q) return lines;
  const terms = searchTerms(q);
  const i = lines.findIndex((l) => {
    l.folded ??= fold(l.text || ''); // (the lines of a note are kept as long as the note)
    return terms.some((t) => l.folded.includes(t) || l.due?.includes(t));
  });
  const from = i > 1 ? i - 1 : 0;
  return lines.slice(from, from + 8).filter((l, k, a) => !(l.type === 'gap' && (k === 0 || k === a.length - 1)));
}

/** The part of a line around the first match. Chinese and Japanese characters are twice as wide, so half as many fit
 *  before it. */
export function snippet(text, q) {
  const i = q ? (findIn(text, searchTerms(q))[0]?.[0] ?? -1) : -1;
  const before = hasCjk(text) ? 20 : 40;
  return i > before * 1.5 ? '…' + text.slice(i - before) : text;
}

/** The part of the text in a note's pictures around the search's first word, when the note itself doesn't have it. */
export function inPictures(note, q) {
  const [first] = searchTerms(q);
  const at = first && note.ocr_text ? findIn(note.ocr_text, [first])[0]?.[0] : undefined;
  if (at === undefined || fold(`${note.title}\n${note.content}`).includes(first)) return null;
  return (at > 30 ? '…' : '') + note.ocr_text.slice(Math.max(0, at - 30), at + 60);
}

export function firstImage(md) {
  const re = /!\[[^\]]*]\(([^)\s]+)/g;
  let m;
  while ((m = re.exec(md || ''))) if (!/\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i.test(m[1])) return m[1];
  return null;
}

// The text search looks through, folded (src/fold.js) and built once per version of a note: what people read, and the
// Markdown (so the addresses behind links are found too).
const haystacks = new WeakMap();
export function searchText(n) {
  let h = haystacks.get(n);
  if (h == null) {
    const text = n.locked ? '' : `${n.content}\n${plainNote(n.content)}\n${n.ocr_text || ''}`;
    h = fold(`${n.title}\n${(n.tags || []).join(' ')}\n${text}`);
    haystacks.set(n, h);
  }
  return h;
}

/** The notes a search finds: those with all of its words. */
export function searchNotes(notes, q) {
  const terms = searchTerms(q);
  if (!terms.length) return notes;
  return notes.filter((n) => {
    const text = searchText(n);
    return terms.every((term) => text.includes(term));
  });
}

/** Builds that text of all notes ahead, a little at a time, so the first letter typed doesn't wait for it. Returns a
 *  function that stops it. */
export function readySearch(notes) {
  let i = 0;
  let timer = 0;
  const some = () => {
    for (const end = performance.now() + 6; i < notes.length && performance.now() < end; i++) searchText(notes[i]);
    if (i < notes.length) timer = setTimeout(some, 4);
  };
  timer = setTimeout(some, 4);
  return () => clearTimeout(timer);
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
