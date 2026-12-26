// The module's texts in the app's language (the SDK's connect() says which). As in the app, the English text is the
// key; words.test.js checks that every text has its translations. Numbers and times are written by the browser.
import { TEXTS } from './texts.js';

let lang = 'en';
let texts = null;

/** 'en', 'ja', 'zh-Hans' or 'zh-Hant'; anything else reads as English. */
export function setLanguage(id) {
  lang = TEXTS[id] ? id : 'en';
  texts = TEXTS[id] || null;
  document.documentElement.lang = lang;
}

const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (whole, name) => (vars && name in vars ? (typeof vars[name] === 'number' ? num(vars[name]) : vars[name]) : whole));
const num = (n) => new Intl.NumberFormat(lang).format(n);

/** t('{n} due', { n: 3 }) */
export const t = (text, vars) => fill(texts?.[text] || text, vars);
/** Text with a count: tn(3, '{n} card', '{n} cards'). Translations have one form, under the second text. */
export const tn = (n, one, other, vars) => fill(texts?.[other] || (n === 1 ? one : other), { n, ...vars });

/** "a · b", without the parts that aren't there. */
export const list = (parts) => parts.filter(Boolean).join(' · ');

/** "93%" */
export const percent = (share) => new Intl.NumberFormat(lang, { style: 'percent' }).format(share);
/** The app's language, for speech.js. */
export const language = () => lang;
/** "French": a language's name in the app's language. */
export function languageName(code) {
  try {
    const name = new Intl.DisplayNames([lang], { type: 'language' }).of(code);
    return name[0].toLocaleUpperCase(lang) + name.slice(1);
  } catch {
    return code;
  }
}
/** A day in words: "Mon 5 Jan", or as `format` (Intl's options) says. */
export const dayName = (at, format = { weekday: 'short', day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, format).format(new Date(at * 1000));

/** "10 min", "3 days", "1.5 yrs" */
export const amount = (n, unit) =>
  new Intl.NumberFormat(lang, { style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: unit === 'year' && n < 10 ? 1 : 0 }).format(n);

/** "tomorrow", "in 3 days", "in 10 minutes": when a time is, seen from now (both in seconds). */
export function relative(at, now) {
  const word = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  const days = Math.round((new Date(at * 1000).setHours(12, 0, 0, 0) - new Date(now * 1000).setHours(12, 0, 0, 0)) / 86400_000);
  if (days >= 60) return word.format(Math.round(days / 30.4), 'month');
  if (days >= 1) return word.format(days, 'day');
  const minutes = Math.max(1, Math.round((at - now) / 60));
  return minutes < 60 ? word.format(minutes, 'minute') : word.format(Math.round(minutes / 60), 'hour');
}

/** "M", "T"...: the day a time is on. */
export const weekday = (at) => new Intl.DateTimeFormat(lang, { weekday: 'narrow' }).format(new Date(at * 1000));

/** Why there are no more new cards today, for `limit` a day. */
export const noneLeft = (limit) => (limit ? t('More new cards tomorrow') : `${t('New cards a day')}: ${t('None')}`);

/** What to tell people about an error from the app: what it means when we know, else `fallback`. */
export function trouble(e, fallback) {
  if (e?.code === 'rate_limited') return t('That was a lot at once. Wait a minute.');
  if (e?.code === 'storage_full') return t("There is no room left to keep what you've learnt.");
  if (e?.code === 'consent_needed') return t('Allow Flashcards to use your notes first.');
  if (e?.code === 'locked') return t("Locked notes can't have cards.");
  if (e?.code === 'read_only') return t('You can only view this note.');
  return fallback;
}
