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
      return what ? t('Unexpected “{what}”', { what }) : t('Incomplete formula');
    case 'name':
      return t('“{what}” not found', { what });
    case 'function':
      return t('Function “{what}” not found', { what });
    case 'gone':
      return t('Referenced cell deleted');
    case 'self':
      return t('Circular reference');
    case 'zero':
      return t('Division by zero');
    case 'number':
      return t("“{what}” isn't a number", { what });
    case 'above':
      return what ? t('Column needs a function, e.g. sum({what})', { what }) : t('Range needs a function, e.g. sum(B2:B5)');
    case 'arguments':
      return t('Missing or invalid argument');
    case 'units': {
      const [a, b] = what.split('\n');
      return a && b ? t('Incompatible units: {a}, {b}', { a, b }) : t('Only days, weeks, months or years can be added to dates');
    }
    default:
      return t('Formula too complex');
  }
}
