// The app's texts in the person's language. The English text in the code is the key: t('Settings') returns it
// as it is in English and looks it up in locales/<language>.json otherwise, so English needs no extra file and a
// text without a translation still reads as English. README.md says how to write texts and add a language.
import { createElement, Fragment, useSyncExternalStore } from 'react';
import { API_BASE } from '../config';
import { languageOf, matchLanguage, pickLanguage, tagFor } from './languages';
import { msg } from './msg';

export { msg };
export { LANGUAGES } from './languages';

const PREF_KEY = 'notes.lang'; // the language chosen on this device; not set: the browser's
let lang = 'en';
let texts = null; // { English: translation }, or null in English
let plural = null; // Intl.PluralRules, made when a translation has several forms
const listeners = new Set();

// ---- Texts ----

const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? (vars[name] ?? '') : whole));
// "Open||status" is "Open" in the context "status".
const plain = (key) => key.split('||')[0];
const keyOf = (text, vars) => (vars?.ctx ? msg(text, vars.ctx) : text);
const lookUp = (key) => texts?.[key] || plain(key);

function lookUpCount(n, one, other, vars) {
  const found = texts?.[keyOf(other, vars)];
  if (!found) return n === 1 ? one : other;
  if (typeof found === 'string') return found;
  plural ||= new Intl.PluralRules(lang);
  return found[plural.select(n)] ?? found.other;
}

/** The text in the app's language, with {name}s filled in from `vars`. `vars.ctx` tells apart same words with different meanings. */
export function t(text, vars) {
  const found = lookUp(keyOf(text, vars));
  return vars ? fill(found, vars) : found;
}

/** Text with a count: tn(3, '{n} note', '{n} notes'). {n} is the count, written the way the language does. */
export const tn = (n, one, other, vars) => fill(lookUpCount(n, one, other, vars), { n: num(n), ...vars });

// "{name} and <b>bold</b>" as React nodes: {name} is a value or an element, <b> a function that wraps what's inside.
function nodes(text, vars) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(/\{(\w+)\}|<(\w+)>(.*?)<\/\2>/gs)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    if (m[1]) out.push(m[1] in vars ? vars[m[1]] : m[0]);
    else out.push(typeof vars[m[2]] === 'function' ? vars[m[2]](nodes(m[3], vars)) : m[3]);
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return createElement(Fragment, null, ...out);
}
/** t() for text with elements in it: tx('Shared by <b>{name}</b>', { name, b: (c) => <b>{c}</b> }). */
export const tx = (text, vars) => nodes(lookUp(keyOf(text, vars)), vars);
/** tn() for text with elements in it. */
export const txn = (n, one, other, vars) => nodes(lookUpCount(n, one, other, vars), { n: num(n), ...vars });

/** A text that brings its own translations, as in a web app manifest: localized({ name, name_localized: { ja } }, 'name').
 *  `other` is for a language it doesn't come in: the text as it is, or something better. */
export function localized(from, key, other = from[key]) {
  const own = from[`${key}_localized`];
  return (own && own[tagFor(Object.keys(own), lang)]) || other;
}

/** "A, B and C" the way the language joins a list. (British English for English: American adds a comma before "and".) */
export const listOf = (items) =>
  items.length < 2 ? items[0] || '' : new Intl.ListFormat(lang === 'en' ? 'en-GB' : locale(), { style: 'long', type: 'conjunction' }).format(items);

/** "A, B, C" with the language's own list comma: for lists that aren't part of a sentence. */
export const commas = (items) => (items.length ? items.reduce((a, b) => t('{a}, {b}', { a, b })) : '');
/** "Text (more)" with the language's own brackets. */
export const aside = (text, more) => t('{text} ({more})', { text, more });

/** Sentences one after another: with a space between them, or without one after a full-width full stop. */
export const sentences = (...all) => all.filter(Boolean).reduce((text, next) => (text ? `${text}${/[。！？]$/.test(text) ? '' : ' '}${next}` : next), '');

// Texts the server sends (errors mostly) are English; the ones people can meet are listed in serverTexts.js.
// Those with values in them are found by pattern.
let patterns = null;
const known = (value) => (typeof texts[value] === 'string' && texts[value]) || value;
/** A server's message in the app's language, or as it came when it has no translation. A name in it that is one of the
 *  app's own (a feature: "Template marketplace is turned off for this account") is translated too. */
export function serverText(text) {
  if (!text || !texts) return text;
  const found = texts[msg(text, 'server')];
  if (found) return found;
  patterns ||= Object.keys(texts)
    .filter((k) => k.endsWith('||server') && k.includes('{'))
    .map((k) => {
      const names = [];
      const re = plain(k)
        .split(/\{(\w+)\}/)
        .map((part, i) => (i % 2 ? (names.push(part), '(.+?)') : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      return { re: new RegExp(`^${re.join('')}$`), names, key: k };
    });
  for (const { re, names, key } of patterns) {
    const m = re.exec(text);
    if (m) return fill(lookUp(key), Object.fromEntries(names.map((name, i) => [name, known(m[i + 1])])));
  }
  return text;
}

// ---- Language ----

/** The app's language now ('en', 'ja', ...). */
export const language = () => lang;
/** What is chosen in Settings: a language, or 'system'. */
export function languagePref() {
  const saved = localStorage.getItem(PREF_KEY);
  return languageOf(saved) ? saved : 'system';
}
const resolve = (pref) => (pref === 'system' ? pickLanguage(navigator.languages?.length ? navigator.languages : [navigator.language]) : pref);
/** The app's language in its own words, and the one "System default" stands for on this device. */
export const languageName = () => languageOf(lang).name;
export const systemLanguageName = () => languageOf(resolve('system')).name;

let formats = null; // what locale() found for this language
let numbers = null;
/**
 * The locale for dates, numbers and sorting: the browser's own where it speaks the app's language (so en-GB or
 * zh-SG keep their formats), else the first of the person's languages that does, else the app's language.
 * The browser's own isn't always navigator.language: that is the language asked of web pages, and a browser with
 * English menus can ask for Japanese pages.
 */
export const locale = () =>
  (formats ||= [new Intl.DateTimeFormat().resolvedOptions().locale, ...(globalThis.navigator?.languages || [])].find((tag) => matchLanguage(tag) === lang) || lang);
let collator = null;
/** Compares two names for sorting, the way the language orders them and with numbers by their value: 2 comes before 10. */
export const compareText = (a, b) => (collator ||= new Intl.Collator(locale(), { numeric: true })).compare(a || '', b || '');
/** A number written the way the language does: 12,345. */
export const num = (n) => (typeof n === 'number' ? (numbers ||= new Intl.NumberFormat(locale())).format(n) : n);

async function textsOf(id) {
  const { load } = languageOf(id);
  if (!load) return null;
  try {
    return (await load()).default;
  } catch {
    // Two things leave the file out of reach with the server there: an app that is older than the server (whose
    // file has another name now), and a browser that remembers a module it couldn't fetch once and doesn't ask
    // again. So take the file the server has today, under an address not asked for yet.
    const files = await (await fetch('/locales.json', { cache: 'no-store' })).json();
    return (await import(/* @vite-ignore */ `/${files[id]}?${Date.now()}`)).default;
  }
}

function setLanguage(id, found) {
  lang = id;
  texts = found;
  plural = null;
  formats = null;
  numbers = null;
  collator = null;
  patterns = null;
  document.documentElement.lang = id;
  tellServiceWorker();
  listeners.forEach((l) => l());
}

// The service worker shows reminders and fetches the language's file along with an app update
// (public/push-sw.js), and can't read localStorage: it finds the language and its few texts in a cache, and
// where the API is, for the buttons on a reminder.
const WORDS = [msg('Reminder'), msg('Note reminder'), msg('Locked note'), msg('Snooze 1 hour'), msg('Done'), msg('No connection. Try again in a moment.')];
function tellServiceWorker() {
  if (typeof caches === 'undefined') return;
  const words = Object.fromEntries(WORDS.map((k) => [k, lookUp(k)]));
  caches
    .open('settings')
    .then((c) => c.put('/__language', new Response(JSON.stringify({ lang, words, api: API_BASE }), { headers: { 'Content-Type': 'application/json' } })))
    .catch(() => {}); // private windows may refuse
}

/** Called once before the app is drawn. If the language can't be fetched (first start offline), English is shown. */
export async function startLanguage() {
  const id = resolve(languagePref());
  try {
    setLanguage(id, await textsOf(id));
  } catch {
    setLanguage('en', null);
  }
}

let picks = 0;
/**
 * Choose a language ('system' or an id). Fetches its texts first, which throws offline if this device never had
 * them. Then the whole app is drawn again (see useLanguage in main.jsx): `redraw` gets the function that does it,
 * to put a transition around. True when that was done, false when another language was picked in the meantime.
 */
export async function chooseLanguage(pref, redraw) {
  const pick = ++picks;
  const id = resolve(pref);
  let found;
  try {
    found = await textsOf(id);
  } catch (e) {
    if (pick === picks) throw e;
  }
  if (pick !== picks) return false;
  const save = () => (pref === 'system' ? localStorage.removeItem(PREF_KEY) : localStorage.setItem(PREF_KEY, pref));
  if (id === lang) save(); // English chosen where it was the system's: nothing to draw
  else
    redraw(() => {
      save();
      setLanguage(id, found);
    });
  return true;
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** The app's language, as state. main.jsx keys the app on it, so other components just call t() while rendering. */
export const useLanguage = () => useSyncExternalStore(subscribe, language);
