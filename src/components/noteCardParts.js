import { attachmentsIn } from './attachments';
import { imageSize } from '../media';
import { getPref } from '../prefs';
import { hasCjk } from '../cjk';
import { findIn, fold, searchTerms } from '../fold';
import { language } from '../i18n';
import { plainNote } from '../markdown/plain';
import { previewLines } from '../preview';
import { cardText, columnsForText, letterWidth, textScale } from '../textScale';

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

/** A title that goes on for longer is cut off. */
export const TITLE_LINES = 4;

// A card's likely height in px, from its data only (Masonry places cards with it before they're drawn), at the usual
// width of a card's text: two columns on a phone, cards about 280 px wide elsewhere. (With large text, fewer and wider ones.)
const estimates = new WeakMap();
export function estimateCard(note) {
  const [columns, normal] = globalThis.innerWidth < 600 ? [2, 150] : [4, 250];
  const text = `${normal} ${cardText()}`;
  let e = estimates.get(note);
  if (e?.text !== text) {
    const room = ((normal + AROUND) * columns) / columnsForText(columns) - AROUND;
    estimates.set(note, (e = { text, h: measureCard(note, room, textScale(), letterWidth()) }));
  }
  return e.h;
}
const AROUND = 46; // the edges of a card and the gap to the next one
// How many lines a text takes with letters about `size` px wide (Chinese and Japanese ones are twice as wide), up to max.
const rows = (text, size, room, max) => Math.min(max, Math.ceil((text.length * size * (hasCjk(text) ? 2 : 1)) / room) || 1);
const LINE = 20;
const HEIGHT = {
  gap: () => 6,
  heading: () => LINE,
  bullet: (l, letter, room) => LINE * rows(l.text, letter, room - 14, 2),
  text: (l, letter, room) => LINE * rows(l.text, letter, room, 3),
  task: (l, letter, room) => LINE * rows(l.text + (l.due ? ' '.repeat(16) : ''), letter, room - 24, 9) + 2,
};
// (In px of normal text, which `scale` makes larger: `room` has fewer of them then.)
function measureCard(note, width, scale, wider) {
  const room = width / scale;
  const letter = 6.8 * wider;
  const { img, lines } = cardParts(note, '', getPref('tickedToBottom'));
  let h = 34 + 28; // the edges, and the row with the date
  if (note.title) h += scale * 21 * rows(note.title, 8.4 * wider, room, TITLE_LINES);
  if (lines.length) h += lines.reduce((sum, l) => sum + scale * HEIGHT[l.type](l, letter, room), 4);
  if (note.locked) h += 24;
  if (note.permission && note.permission !== 'owner') h += 24;
  if (img) {
    const size = imageSize(img, note.image_sizes);
    h += Math.min(180, size ? ((width + 34) * size[1]) / size[0] : 160);
  }
  const chips = [...(note.reminder_at ? [note.reminder_repeat ? 17 : 14] : []), ...(note.tags || []).slice(0, 3).map((l) => l.length)];
  if (chips.length) h += 4 + scale * 28 * Math.ceil(chips.reduce((w, n) => w + n * 6.5 + 40, 0) / (room + 20));
  return h;
}
