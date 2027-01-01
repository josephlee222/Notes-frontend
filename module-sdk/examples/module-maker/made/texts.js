// Words in the app's language, with what stands in {…} worked out: t('{glasses} of {goal} glasses') needs nothing else, the module's data is
// there by name. What is shown is written the way the language does: 1,234.5 and 30 Dec 2026.
import { commas, dateOf, dateText, num, t as lookUp } from 'notes-kit';
import { data } from './data.js';
import { fillIn } from './expr.js';
import { now } from './now.js';

/** A value as people read it. */
export function show(value) {
  if (value == null) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? num(value, { maximumFractionDigits: 2 }) : '';
  if (typeof value === 'boolean') return lookUp(value ? 'Yes' : 'No');
  if (Array.isArray(value)) return commas(value.map(show));
  if (typeof value === 'object') return show(value.title ?? value.name ?? '');
  return /^\d{4}-\d\d-\d\d$/.test(value) && dateOf(value) ? dateText(value) : String(value);
}

const own = (from, name) => from != null && typeof from === 'object' && Object.hasOwn(from, name);
/** Where a name in a sum is looked for: first what it is given, then the thing in the list, then the data, then note, given and the rest. */
export const namesOf = (values) => (name) => {
  if (own(values, name)) return values[name];
  if (own(values?.item, name)) return values.item[name];
  if (name in data) return data[name];
  return own(now, name) ? now[name] : undefined;
};

/** t('Goal reached!'), t('{glasses} glasses to go'), t('{title} was added', { title }): the translation of the text, filled in. */
export const t = (text, values) => fillIn(lookUp(String(text ?? '')), namesOf(values), show);
/** tn(3, '{n} book', '{n} books'): for languages that tell one from several. */
export const tn = (n, one, several, values) => t(n === 1 && lookUp(several) === several ? one : several, { n, ...values });
