// The module's texts in the app's language (the SDK's connect() says which). As in the app, the English text is the key;
// texts.test.js finds one that has no translation. Dates are written by the browser.
import { dateOf } from './days.js';
import { TEXTS } from './texts.js';

let lang = 'en';
let texts = null;

/** 'en', 'ja', 'zh-Hans' or 'zh-Hant'; anything else reads as English. */
export function setLanguage(id) {
  lang = TEXTS[id] ? id : 'en';
  texts = TEXTS[id] || null;
  document.documentElement.lang = lang;
}

const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (whole, name) => vars?.[name] ?? whole);
/** t('How was {day}?', { day }) */
export const t = (text, vars) => fill(texts?.[text] || text, vars);
export const num = (n) => new Intl.NumberFormat(lang).format(n);
/** Text with a count: tn(3, '{n} day', '{n} days'). Translations have one form, under the second text. */
export const tn = (n, one, other) => fill(texts?.[other] || (n === 1 ? one : other), { n: num(n) });

/** What belongs to one thing, one after the other: "Today, Sunday 27 December". What is empty is left out. */
export const together = (...parts) => parts.filter(Boolean).join({ ja: '、', 'zh-Hans': '，', 'zh-Hant': '，' }[lang] || ', ');

// (English as the browser writes it: 27 December or December 27.)
const write = (day, format) => new Intl.DateTimeFormat((lang === 'en' && navigator.languages?.find((l) => /^en\b/i.test(l))) || lang, format).format(dateOf(day));
/** "Sunday 27 December", with the year when that isn't `year`. */
export const dayName = (day, year) => write(day, { weekday: 'long', day: 'numeric', month: 'long', ...(day.slice(0, 4) !== year && { year: 'numeric' }) });
/** "December 2026" */
export const monthName = (month) => write(month, { month: 'long', year: 'numeric' });
/** "Dec" */
export const monthShort = (month) => write(month, { month: 'short' });
/** "December". (The long name in Chinese is 十二月, which nobody writes beside 27日.) */
export const monthLong = (month) => write(month, { month: lang.startsWith('zh') ? 'short' : 'long' });
/** "2026", or "2026年" */
export const yearName = (year) => write(`${year}-06`, { year: 'numeric' });
/** Monday (0) to Sunday (6): "M" as narrow, "Mon" as short, "Monday" as long. */
export const weekdayName = (i, width) => write(`2024-01-0${i + 1}`, { weekday: width }); // (that month began on a Monday)

/** What to tell people about an error from the app: what it means when we know, else `fallback`. */
export function trouble(e, fallback) {
  if (e?.code === 'rate_limited') return t('That was a lot at once. Wait a minute.');
  if (e?.code === 'storage_full') return t('There is no room left to keep your days.');
  if (e?.code === 'consent_needed') return t('Allow Mood garden to keep its own data first.');
  return fallback;
}
