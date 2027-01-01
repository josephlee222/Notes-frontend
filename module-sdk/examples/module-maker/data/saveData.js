// What the dialog has in hand becomes part of the project, and the names that are written there are checked. Plain, with tests.
import { t } from 'notes-kit';
import { isName, nameFrom, removeData, renameData } from '../model/project.js';
import { fieldsObject, renameField } from './fields.js';
import { usesOf } from './uses.js';
import { shaped } from './values.js';

/** What people write as a name, as it is used in sums and code: { name, wrong }. 'Glasses drunk' -> glassesDrunk. taken: the other names that are there. */
export function nameOf(text, taken = []) {
  const words = String(text ?? '').trim();
  if (!words) return { name: '', wrong: '' };
  const name = isName(words) ? words : nameFrom(words, '');
  if (!name) return { name, wrong: /\p{L}/u.test(words) ? t('This word means something else in sums. Choose another one.') : t('A name needs letters, such as glasses.') };
  return { name, wrong: taken.includes(name) ? t('There is one with this name already') : '' };
}

/**
 * The project with this data in it, as one change. was: what it was called (nothing for a new one); name; kind, start, keep, daily; fields: [{ name, kind, was? }] and
 * things: [{ id?, [name]: value }] for a list of things.
 */
export function saveData(project, { was, name, kind, start, keep = 'person', daily, fields = [], things = [] }) {
  let now = project;
  const before = project.data[was]?.fields || {};
  const isThings = kind === 'records';
  if (isThings && was) {
    // (By way of names that nobody has, so that two fields can change places.)
    const moved = fields.filter((f) => f.was && f.was !== f.name);
    moved.forEach((f, i) => (now = renameField(now, was, f.was, `$moved${i}`)));
    const between = Object.fromEntries(moved.map((f, i) => [`$moved${i}`, { kind: f.kind }]));
    now = { ...now, data: { ...now.data, [was]: { ...now.data[was], fields: { ...now.data[was].fields, ...between } } } };
    moved.forEach((f, i) => (now = renameField(now, was, `$moved${i}`, f.name)));
  }
  const field = {
    kind,
    // (Each thing has an id of its own from the start: then two devices mean the same one by it.)
    start: isThings ? withIds(shaped(things, fields.map(({ name: own, kind: of }) => ({ name: own, kind: of })))) : start,
    keep,
    ...(daily && keep === 'person' && { daily: true }),
    ...(isThings && { fields: fieldsObject(fields, before) }),
  };
  if (!was) return { ...now, data: { ...now.data, [name]: field } };
  now = { ...now, data: Object.fromEntries(Object.entries(now.data).map(([key, old]) => [key, key === was ? field : old])) };
  return renameData(now, was, name);
}
const howOften = (project, name) => usesOf(project, name).reduce((n, { count = 1 }) => n + count, 0);
/**
 * The names with which something would show a field where it shows data now: in a list, the fields of its things come first. They are that of the data itself, which is called so in a
 * list with such a field, or those of fields, in a list that shows data called so. given: as for saveData().
 */
export function hiddenNames(project, given) {
  const { was, name, kind, fields = [] } = given;
  const isField = Object.values(project.data).some((field) => Object.hasOwn(field.fields || {}, name));
  const own = kind === 'records' ? fields.map((field) => field.name).filter((one) => !Object.hasOwn(project.data[was].fields || {}, one) && Object.hasOwn(project.data, one)) : [];
  const asked = [...(name !== was && isField ? [[was, name]] : []), ...own.map((one) => [one, one])];
  const then = asked.length && saveData(project, given);
  return asked.filter(([before, now]) => howOften(then, now) < howOften(project, before)).map(([, now]) => now);
}
export function withIds(things) {
  const taken = new Set(things.map((thing) => String(thing.id ?? '')));
  let n = 0;
  const next = () => {
    do n++;
    while (taken.has(`s${n}`));
    return `s${n}`;
  };
  return things.map((thing) => (thing.id == null ? { id: next(), ...thing } : thing));
}

/** Without this data. What used it stays as it is: the list of what to look at says where. */
export const withoutData = (project, name) => {
  const now = removeData(project, name);
  // (A search that writes into nothing would stop the page.)
  const searched = Object.entries(now.screens).filter(([, s]) => s.search === name);
  return searched.length ? { ...now, screens: { ...now.screens, ...Object.fromEntries(searched.map(([key, s]) => [key, { ...s, search: undefined }])) } } : now;
};
