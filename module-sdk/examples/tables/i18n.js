// The module's words in the app's language, and numbers the way that language writes them. The English text is the key;
// the other languages are in texts-<language>.js.
import { writeIn } from './numbers.js';

const OTHERS = ['ja', 'zh-Hans', 'zh-Hant'];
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
  const language = lang || 'en';
  document.documentElement.lang = language;
  // The browser's own way to write numbers, when it is for this language and with a point for the decimals, which is what
  // tables and formulas are written with.
  const own = [...(navigator.languages || [])].find((tag) => script(tag) === script(language));
  locale = own && new Intl.NumberFormat(own).format(1.5) === '1.5' ? own : language;
  writeIn(locale);
  words = OTHERS.includes(language) ? await import(`./texts-${language}.js`).then((m) => m.default, () => null) : null;
}
export const speaksEnglish = () => !words;
/** Whether someone here may write with an input method, which puts words together out of several keys (Japanese, Chinese). */
export const composes = () => [document.documentElement.lang, ...(navigator.languages || [])].some((tag) => /^(ja|zh|yue|ko|vi)\b/i.test(tag));

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, k) => (values && k in values ? values[k] : all));
export const t = (text, values) => fill(words?.[text] || text, values);
/** One of two English texts by the count, {n}. (The other languages here have no plural.) */
export const tn = (n, one, other, values) => fill(words?.[other] || (n === 1 ? one : other), { n: new Intl.NumberFormat(locale).format(n), ...values });
export const compareText = (a, b) => a.localeCompare(b, locale, { numeric: true, sensitivity: 'base' });

/** What is wrong with a formula, in words (a FormulaError of formula.js). */
export function troubleText({ code, about: what }) {
  switch (code) {
    case 'syntax':
      return what ? t('“{what}” doesn’t fit here', { what }) : t('The formula isn’t finished');
    case 'name':
      return t('There is nothing called “{what}”', { what });
    case 'function':
      return t('There is no function called “{what}”', { what });
    case 'gone':
      return t('It uses a cell that is gone');
    case 'self':
      return t('It uses its own result');
    case 'zero':
      return t('It divides by zero');
    case 'number':
      return t('“{what}” isn’t a number', { what });
    case 'above':
      return what ? t('Say what to do with the column, like sum({what})', { what }) : t('Say what to do with the cells, like sum(B2:B5)');
    case 'arguments':
      return t('Something is missing between the brackets');
    case 'units': {
      const [a, b] = what.split('\n');
      return a && b ? t('“{a}” and “{b}” don’t go together', { a, b }) : t('To a date you can only add days, weeks, months and years');
    }
    default:
      return t('This is too much to work out');
  }
}
