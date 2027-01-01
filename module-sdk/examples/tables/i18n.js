// The module's words in other languages, how numbers are written, and what is wrong with a formula.
import { language, locale, t, tn as counted } from 'notes-kit';
import { writeIn, writeNumber } from './numbers.js';
import { NONE } from './units.js';

export const TEXTS = { ja: () => import('./texts-ja.js'), 'zh-Hans': () => import('./texts-zh-Hans.js'), 'zh-Hant': () => import('./texts-zh-Hant.js') };

/** Write numbers the browser's own way, as long as that has a point for the decimals, which is what tables and formulas are written with. */
export const writeAsHere = () => writeIn(new Intl.NumberFormat(locale()).format(1.5) === '1.5' ? locale() : language());
/** How many, written like the numbers in the table: "1,200", and not "1.200" for someone who reads English in Germany. */
export const count = (n) => writeNumber({ n, unit: NONE, places: 0, fixed: true });
/** Text with a count, as in the kit, but with {n} written that way. */
export const tn = (n, one, other, values) => counted(n, one, other, { n: count(n), ...values });

/** Whether someone here may write with an input method, which puts words together out of several keys (Japanese, Chinese). */
export const composes = () => [language(), ...(navigator.languages || [])].some((tag) => /^(ja|zh|yue|ko|vi)\b/i.test(tag));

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
