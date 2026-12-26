// The module's words in the app's language, and dates the way that language writes them. The English text is the key;
// the other languages are in texts-<language>.js.
import { dayOf } from './board.js';

const OTHERS = ['ja', 'zh-Hans', 'zh-Hant'];
let language = 'en';
let words = null;
let locale;

const script = (tag) => {
  try {
    const l = new Intl.Locale(tag).maximize();
    return `${l.language}-${l.script}`;
  } catch {
    return null;
  }
};

/** Speak the app's language (connect() says which). English until the texts are there, and when they can't be had. */
export async function speak(lang) {
  language = lang || 'en';
  document.documentElement.lang = language;
  // The browser's own way to write dates (day or month first), when it is for this language.
  locale = [...(navigator.languages || [])].find((tag) => script(tag) === script(language)) || language;
  words = OTHERS.includes(language) ? await import(`./texts-${language}.js`).then((m) => m.default, () => null) : null;
}
export const speaksEnglish = () => !words;

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, k) => (values && k in values ? values[k] : all));
export const t = (text, values) => fill(words?.[text] || text, values);
/** One of two English texts by the count, {n}. (The other languages here have no plural.) */
export const tn = (n, one, other, values) => fill(words?.[other] || (n === 1 ? one : other), { n: new Intl.NumberFormat(locale).format(n), ...values });
export const compareText = (a, b) => a.localeCompare(b, locale, { numeric: true, sensitivity: 'base' });
/** A note's title in words, whatever it has. */
export const titleOf = (note) => (note.locked ? t('Locked note') : note.title?.trim() || t('Untitled'));

const format = (d, options) => new Intl.DateTimeFormat(locale, options).format(d);
export const timeText = (d) => format(d, { hour: 'numeric', minute: '2-digit' });
export const longDate = (d) => format(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/** "2026-12-30" in few words: Today, Tomorrow, Wed, 30 Dec. A day that doesn't exist (a slip of the pen) stays as it is. */
export function dayText(day, now = new Date()) {
  const [y, m, date] = day.split('-').map(Number);
  const d = new Date(y, m - 1, date);
  if (dayOf(d) !== day) return day;
  const days = Math.round((d - new Date(`${dayOf(now)}T00:00:00`)) / 86400000);
  if (days === 0) return t('Today');
  if (days === 1) return t('Tomorrow');
  if (days === -1) return t('Yesterday');
  if (days > 1 && days < 7) return format(d, { weekday: 'short' });
  return format(d, { day: 'numeric', month: 'short', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
}
/** A moment: the day, and the time today. */
export function momentText(iso, now = new Date()) {
  const d = new Date(iso);
  const day = dayOf(d);
  return day === dayOf(now) ? `${t('Today')} ${timeText(d)}` : dayText(day, now);
}
