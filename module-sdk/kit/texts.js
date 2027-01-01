// Words in the app's language, and numbers and names the way that language writes them. As in the app, the English text is the key:
// t('Add a card') is "Add a card" in English and its translation in any other language that has one.
import { OWN } from './words.js';

let id = 'en';
let texts = null;
let tag;

const script = (locale) => {
  try {
    const l = new Intl.Locale(locale).maximize();
    return `${l.language}-${l.script}`;
  } catch {
    return null;
  }
};

/**
 * Speak the app's language, which connect() tells: await speak(hello.language, TEXTS). TEXTS holds your texts per language,
 *   { ja: { 'Add a card': 'カードを追加' }, 'zh-Hans': { … }, 'zh-Hant': { … } }
 * or for a language a function that fetches them: { ja: () => import('./texts-ja.js') }. The app's languages are en, ja,
 * zh-Hans and zh-Hant. A language that you have no texts for reads as English, all of it; so does a text that has no translation.
 * Words that the kit has itself (Cancel, Undo, Today: see words.js) need none.
 */
export async function speak(language, all = {}) {
  const given = Object.hasOwn(all, language) ? all[language] : null;
  const take = (found) => {
    texts = found?.default || found;
    id = texts ? language : 'en';
    tag = undefined;
    made.clear();
    document.documentElement.lang = id;
  };
  if (typeof given !== 'function') return take(given);
  // (What is drawn before its words are there has the language already: the letters of its font, its numbers and the order of its names.)
  take({});
  return take(await (async () => given())().catch(() => null));
}
const made = new Map();
/** One of Intl's for this language: intl('ListFormat', { type: 'unit' }). Making one takes long, so they are kept. */
export function intl(kind, options) {
  const key = `${kind} ${JSON.stringify(options)}`;
  if (!made.has(key)) made.set(key, new Intl[kind](locale(), options));
  return made.get(key);
}

/** The language now: 'en', 'ja', 'zh-Hans' or 'zh-Hant'. */
export const language = () => id;
/** How to write dates, numbers and lists for Intl: the browser's own way, when it is for this language (British English, say). */
export const locale = () => (tag ??= [...(globalThis.navigator?.languages || [])].find((l) => script(l) === script(id)) || id);

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, k) => values?.[k] ?? all);
// (Only what was put there: "constructor" is a word like any other.)
const wordOf = (words, text) => (words && Object.hasOwn(words, text) && typeof words[text] === 'string' ? words[text] : null);
const lookUp = (text) => wordOf(texts, text) ?? wordOf(OWN[id], text) ?? text;

/** t('{name} was added', { name }) */
export const t = (text, values) => fill(lookUp(text), values);
/** Text with a count: tn(3, '{n} card', '{n} cards'). Japanese and Chinese have one form, under the second text. */
export const tn = (n, one, other, values) => fill(n === 1 && lookUp(other) === other ? lookUp(one) : lookUp(other), { n: num(n), ...values });
/** The one for this language out of { en, ja, 'zh-Hans', 'zh-Hant' }. */
export const named = (names) => names[id] ?? names.en;

/** "12,345" */
export const num = (n, options) => intl('NumberFormat', options).format(n);
/** "93%", from 0.93 */
export const percent = (share) => num(share, { style: 'percent' });
/** "10 min", "3 days": amount(3, 'day') */
export const amount = (n, unit, options) => num(n, { style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: 0, ...options });
/** What belongs to one thing, one after the other: "Today, Sunday 27 December". What is empty is left out. */
export const commas = (...parts) => parts.flat().filter(Boolean).join({ ja: '、', 'zh-Hans': '，', 'zh-Hant': '，' }[id] || ', ');
/** Compares two names for sorting: names.sort(compareText). 2 comes before 10. */
export const compareText = (a, b) => intl('Collator', { numeric: true, sensitivity: 'base' }).compare(a || '', b || '');
/** A note's title in words, whatever it has. */
export const titleOf = (note) => (note.locked ? t('Locked note') : note.title?.trim() || t('Untitled'));

/**
 * What to tell people about an error from the app: what it means when that is known, else `otherwise` ("Couldn't save that. Try
 * again."). own: your words for some of the codes, { storage_full: t('There is no room left for more boards.') }.
 */
export function trouble(e, otherwise = t("That didn't work. Try again."), own = {}) {
  const code = e?.code ?? '';
  return Object.hasOwn(own, code) ? own[code] : Object.hasOwn(REASONS, code) ? t(REASONS[code]) : otherwise;
}
const REASONS = {
  rate_limited: 'That was a lot at once. Wait a minute.',
  storage_full: 'There is no room left to keep this. Delete something first.',
  quota_full: 'Your storage is full.',
  too_big: 'This file is too big.',
  not_a_picture: 'This file is not a picture that can be used here.',
  consent_needed: 'Allow this module to do that first.',
  locked: 'Locked notes stay closed here.',
  read_only: 'You can only view this note.',
  unknown_method: 'This needs a newer version of the app. Reload it first.',
};
