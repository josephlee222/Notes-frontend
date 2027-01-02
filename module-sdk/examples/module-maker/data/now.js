// What a piece of data is at this moment, while the module runs: in few words, and its things as rows of a table. Plain, with tests.
import { commas, dateOf, dateText, num, t, tn } from 'notes-kit';
import { textOf } from '../preview/values.js';
import { emptyOf, isNumbers, startText } from './values.js';

const SHOWN = 6; // things of a list that are written out
const LETTERS = 60;
const short = (text) => (text.length > LETTERS ? `${text.slice(0, LETTERS).trimEnd()}…` : text);
const inLine = (text) => short(String(text).replace(/\s+/g, ' ').trim());
const number = (n) => num(n, { maximumFractionDigits: 6 });

/** One thing of a list: a number, a day, a text. Of something with fields its first text; '' when it has none. */
function oneOf(value) {
  if (typeof value === 'number') return number(value);
  if (typeof value === 'boolean') return value ? t('Yes') : t('No');
  if (typeof value === 'string') return dateOf(value) ? dateText(value) : inLine(value);
  if (!value || typeof value !== 'object') return String(value);
  if (Array.isArray(value)) return textOf(value, 1);
  const first = Object.entries(value).find(([key, v]) => key !== 'id' && typeof v === 'string' && v.trim());
  return first ? oneOf(first[1]) : '';
}

const IS = {
  number: (v) => typeof v === 'number',
  text: (v) => typeof v === 'string',
  date: (v) => typeof v === 'string' && (!v || !!dateOf(v)),
  yesno: (v) => typeof v === 'boolean',
  list: Array.isArray,
  records: (v) => Array.isArray(v) && v.every((one) => one && typeof one === 'object'),
};
/** Whether it is what it should be. Code can put anything into data. */
export const isOfKind = (kind, value) => !!IS[kind]?.(value);

/** field: as in the project; more: how long a list really is, when only its beginning is here. What isn't of its kind is written as in code: 'abc', undefined. */
export function nowText(field, value, more) {
  const { kind } = field;
  if (!isOfKind(kind, value)) return short(textOf(value, 1));
  if (kind === 'number') return number(value);
  const n = more || value.length;
  if (kind !== 'list' && kind !== 'records') return startText({ kind, start: value });
  if (!n) return t('empty');
  const words = `${commas(value.slice(0, SHOWN).map(oneOf).filter(Boolean))}${n > SHOWN ? '…' : ''}`;
  if (kind === 'list' && n <= SHOWN) return words;
  const many = kind === 'records' || typeof value[0] === 'object' ? tn(n, '{n} record', '{n} records') : isNumbers(value) ? tn(n, '{n} number', '{n} numbers') : tn(n, '{n} text', '{n} texts');
  return words && words !== '…' ? t('{name}: {text}', { name: many, text: words }) : many;
}

/** The fields of the things in a list: [{ name, kind }]. Where nobody wrote them down, those that the first one has. */
export function fieldsOfThings(field, things) {
  const known = Object.entries(field.fields || {}).map(([name, { kind }]) => ({ name, kind }));
  const KIND = { number: 'number', boolean: 'yesno' };
  return known.length ? known : Object.entries(things[0] || {}).filter(([name]) => name !== 'id').map(([name, value]) => ({ name, kind: KIND[typeof value] || 'text' }));
}
/** One of those, in a small table. */
export const cellText = (thing, { name, kind }) => {
  const value = thing?.[name] ?? emptyOf(kind);
  return value === '' ? '' : isOfKind(kind, value) ? oneOf(value) : textOf(value, 1);
};
