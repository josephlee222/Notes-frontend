// What stands on the canvas where there is no data yet: a list with nothing in it shows a few made-up things, so that one sees the parts that are drawn for each.
import { language, t, today } from 'notes-kit';
import { kindOf } from '../model/catalogue.js';
import { allParts, fieldsOf } from '../model/project.js';
import { lookUp } from '../words/dictionary.js';

const BLANK = { number: 0, text: '', yesno: false, date: '', list: [], records: [] };
export const blankOf = (kind) => BLANK[kind] ?? '';
const upper = (name) => name[0].toUpperCase() + name.slice(1).replace(/(\p{Ll})(\p{Lu})/gu, (_, a, b) => `${a} ${b.toLowerCase()}`);
/** What a field is called to the person: 'title' is 'Title', and '标题' where the maker speaks Chinese. A name that isn't a common word stays as it is. */
const called = (name) => lookUp(upper(name), language()) ?? upper(name);
// (A second number is less than the first: 3 of 5 pages.)
const valueOf = (name, kind, n, before) => ({ number: n * Math.max(5 - 2 * before, 1), text: `${called(name)} ${n}`, yesno: n === 2, date: today(), list: [], records: [] })[kind] ?? '';
const made = new WeakMap();

/** Four things such as this list has: its fields filled in, or texts when it has none. items: the sum that gives the list. */
export function samplesOf(project, items) {
  const fields = fieldsOf(project, items);
  if (!fields) return [1, 2, 3, 4].map((n) => `${t('Text')} ${n}`);
  if (!made.has(fields)) made.set(fields, [1, 2, 3, 4].map((n) => ({ id: `sample ${n}`, ...Object.fromEntries(Object.entries(fields).map(([name, { kind }], i, all) => [name, valueOf(name, kind, n, all.slice(0, i).filter(([, f]) => f.kind === 'number').length)])) })));
  return made.get(fields);
}
/** What a screen is given when a list opens it, { fields, sample }: the things of that list. Null when none does. */
export function givenTo(project, screen) {
  for (const { parts } of Object.values(project.screens)) {
    for (const part of allParts(parts)) {
      if (part.props.opens !== screen || !kindOf(part.type).repeats) continue;
      const fields = fieldsOf(project, part.props.items);
      if (fields) return { fields, sample: startsOf(project, part.props.items)?.[0] || samplesOf(project, part.props.items)[0] };
    }
  }
  return null;
}
const startsOf = (project, items) => {
  const start = project.data[String(items).trim()]?.start;
  return Array.isArray(start) && start.length ? start : null;
};
export const sampleNote = () => ({ id: 'sample', title: t('Sample note'), content: t('Sample text'), excerpt: t('Sample text'), tags: [], pinned: false, updated_at: '2026-12-30T08:00:00Z' });
export const sampleNotes = (many = 3) => [1, 2, 3].slice(0, Math.max(1, Math.min(many, 3))).map((n) => ({ ...sampleNote(), id: `sample ${n}`, title: `${t('Sample note')} ${n}` }));
