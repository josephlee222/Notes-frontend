// The guide's words in other languages. They are so many that they have files of their own, fetched with the guide: texts-<language>.js, with the English text as the key,
// and find-<language>.js, with what people type there to find something.
import { language, t } from '../../../kit/texts.js';
import { CHAPTERS, ENTRIES } from './data/index.js';

const FILES = {
  ja: () => Promise.all([import('./texts-ja.js'), import('./find-ja.js')]),
  'zh-Hans': () => Promise.all([import('./texts-zh-Hans.js'), import('./find-zh-Hans.js')]),
  'zh-Hant': () => Promise.all([import('./texts-zh-Hant.js'), import('./find-zh-Hant.js')]),
};
const fetched = new Map(); // language -> a promise, kept so that React's use() can wait for it
let texts = {};
let spoken = {};
const have = (own, find) => {
  texts = own;
  spoken = find;
};

/** Fetch the texts for the language now. Gives null when there is nothing to wait for, in English. When they can't be had, the guide is in English. */
export function loadGuideWords(id = language()) {
  if (!FILES[id]) {
    have({}, {});
    return null;
  }
  if (!fetched.has(id)) fetched.set(id, FILES[id]().then(([file, find]) => have(file.default, find), () => have({}, {})));
  return fetched.get(id);
}
/** A text of the guide in the language now. (Names and help of parts come from the catalogue, which is translated with the rest of the maker: those t() knows.) */
export const tg = (text) => (text ? (Object.hasOwn(texts, text) && texts[text]) || t(text) : '');

/** What the search has to know of the language now: { FIND, SMALL } of find-<language>.js. */
export const spokenWords = () => spoken;

/** Every text of an entry that people read, in order. Not the code, nor the names in it. */
function* textsOf(entry) {
  const rows = (params = []) => params.flatMap((one) => [one.type, one.text]);
  // (Of a part all but this is the catalogue's.)
  if (entry.auto) yield* entry.fields.map((one) => one.type);
  else yield* [entry.title, entry.group, entry.type, entry.text, ...(entry.says || []), ...rows(entry.params), ...rows(entry.fields)];
  if (entry.gives) yield* [entry.gives.type, entry.gives.text, ...rows(entry.gives.fields)];
  yield* (entry.errors || []).map((one) => one.text);
  for (const piece of entry.body || []) yield* textsIn(piece);
}
/** The texts in one piece of a body. */
export function textsIn(piece) {
  if (typeof piece === 'string') return [piece];
  if (piece.table) return [...piece.table.head, ...piece.table.rows.flat()];
  if (piece.params) return piece.params.flatMap((one) => [one.type, one.text]);
  return [piece.heading, piece.tip, ...(piece.list || []), ...(piece.steps || [])].filter(Boolean);
}

/** Every English text of the guide, once: what a texts-<language>.js may have. What is only code or a name needs no translation. */
export const allGuideTexts = () => [...new Set([...CHAPTERS.flatMap((chapter) => [chapter.title, chapter.about]), ...ENTRIES.flatMap((entry) => [...textsOf(entry)])])].filter((text) => text && /\p{L}/u.test(text.replace(/`[^`]*`/g, '').replace(/\]\([^)\s]+\)/g, '')));
/** All words of an entry, in the language now: what the search looks through. */
export const readable = (entry) => [...textsOf(entry), ...(entry.auto ? [entry.title, entry.text, entry.group, ...entry.fields.flatMap((one) => [one.title, one.text])] : [])].filter(Boolean);
