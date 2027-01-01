// What a piece of data starts with, as it is written in a field and read from it. Plain, for the dialog, the list and the tests.
import { dateOf, dateText, num, t, tn } from 'notes-kit';
import { KINDS } from '../model/catalogue.js';

/** The kinds that a field of a thing in a list can have. */
export const FIELD_KINDS = ['text', 'number', 'yesno', 'date'];
export const kindNamed = (kind) => KINDS.find((k) => k.kind === kind) || { kind, name: kind };
export const emptyOf = (kind) => structuredClone(kindNamed(kind).start ?? '');

const NUMBER = /^[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/;
/** A number as people write it, as JavaScript does: 2,5 and the wide ８ of a Japanese keyboard, too. */
export const plainNumber = (text) => String(text ?? '').normalize('NFKC').trim().replace(',', '.').replace('−', '-');
/** '2,5' -> 2.5, or null when it isn't a number. Nothing is 0. */
export function numberFrom(text) {
  const plain = plainNumber(text);
  if (!plain) return 0;
  return NUMBER.test(plain) ? +plain : null;
}
/** A number in a list, not '007' or a phone number: those are texts. */
const isCount = (text) => NUMBER.test(text) && !/^[-+]?0\d/.test(text) && !text.startsWith('+') && text.length < 16;

/** A list as lines, one thing on each, and back. When all of them are numbers it is a list of numbers. */
export const linesOf = (list) => (Array.isArray(list) ? list : []).map((v) => (v && typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''))).join('\n');
export function listFrom(text) {
  const lines = String(text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
  return lines.length && lines.every(isCount) ? lines.map(numberFrom) : lines;
}
export const isNumbers = (list) => !!list?.length && list.every((v) => typeof v === 'number');

/** What a value becomes when its kind changes: as much of it as makes sense in the new one. */
export function convert(value, from, to) {
  if (from === to) return value;
  const list = Array.isArray(value) ? value : null;
  const one = list ? list[0] : value;
  const text = one && typeof one === 'object' ? String(Object.values(one).find((v) => typeof v === 'string') ?? '') : one === true ? t('Yes') : one === false ? '' : String(one ?? '');
  switch (to) {
    case 'number':
      return one === true ? 1 : (numberFrom(text) ?? 0);
    case 'text':
      return from === 'number' && !value ? '' : text;
    case 'yesno':
      return typeof one === 'number' ? one !== 0 : /^(yes|true|1)$/i.test(text) || text === t('Yes');
    case 'date':
      return dateOf(text) ? text : '';
    case 'list':
      if (from === 'records') return list.map((thing) => Object.values(thing || {}).find((v) => typeof v === 'string' || typeof v === 'number')).filter((v) => v != null && v !== '');
      return text && !(from === 'number' && !value) ? listFrom(text) : [];
    case 'records':
      return from === 'list' ? (list || []).map((v) => ({ title: String(v) })) : [];
    default:
      return emptyOf(to);
  }
}

/** Things with exactly these fields: [{ name, kind, was? }], was: what the field was called, in which kind (before). */
export const shaped = (things, fields, before = {}) =>
  (Array.isArray(things) ? things : []).map((thing) => ({
    ...(thing?.id != null && !fields.some((f) => f.name === 'id') && { id: thing.id }),
    ...Object.fromEntries(
      fields.map(({ name, kind, was = name }) => {
        const value = thing?.[was];
        if (value === undefined) return [name, emptyOf(kind)];
        return [name, before[was]?.kind && before[was].kind !== kind ? convert(value, before[was].kind, kind) : value];
      }),
    ),
  }));

/** A start value in few words: 8, “Small”, 3 numbers. */
export function startText({ kind, start, fields }) {
  const list = Array.isArray(start) ? start : [];
  switch (kind) {
    case 'number':
      return num(+start || 0);
    case 'text':
      return start ? t('“{words}”', { words: String(start).replace(/\s+/g, ' ').slice(0, 60) }) : t('empty');
    case 'yesno':
      return start ? t('Yes') : t('No');
    case 'date':
      return dateOf(start) ? dateText(start) : t('No day');
    case 'list':
      if (!list.length) return t('empty');
      return isNumbers(list) ? tn(list.length, '{n} number', '{n} numbers') : tn(list.length, '{n} text', '{n} texts');
    case 'records':
      return list.length ? tn(list.length, '{n} thing', '{n} things') : Object.keys(fields || {}).length ? t('empty') : t('No fields yet');
    default:
      return '';
  }
}
