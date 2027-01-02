// What a module keeps, out of module.json: { glasses: { kind: 'number', start: 0 } }, and the shorter ways of saying it.
import { t } from '../../../kit/texts.js';
import { withIds } from '../data/saveData.js';
import { KINDS } from '../model/catalogue.js';
import { dataKind, keepNamed } from './aliases.js';

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const kindOf = (v) => (typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'yesno' : Array.isArray(v) ? (isObject(v[0]) ? 'records' : 'list') : isObject(v) ? undefined : 'text');
const fits = { number: (v) => Number.isFinite(v), text: (v) => typeof v === 'string', date: (v) => typeof v === 'string', yesno: (v) => typeof v === 'boolean', list: (v) => Array.isArray(v) && !v.some(isObject), records: (v) => Array.isArray(v) && v.every(isObject) };
const shown = (v) => (typeof v === 'string' ? v : JSON.stringify(v) ?? '').slice(0, 40);

/** { kind, start? } of one thing: { kind: 'number', start: 8 }, 'number' or 8. */
function shapeOf(raw) {
  if (!isObject(raw)) return typeof raw === 'string' && dataKind(raw) ? { kind: dataKind(raw) } : { kind: kindOf(raw), start: raw };
  const { start = raw.initial ?? raw.default ?? raw.value } = raw;
  const given = raw.kind ?? raw.type;
  return { kind: given == null ? (raw.fields ? 'records' : kindOf(start)) : dataKind(given), start };
}
/** The fields of the things in a list: { title: 'text' }, ['title'], or what the first ones have. An id is there anyway. */
function fieldsFrom(raw, start, was, say) {
  const given = Array.isArray(raw) ? raw.map((one) => (isObject(one) ? [one.name, one] : [String(one), 'text'])) : isObject(raw) ? Object.entries(raw) : Object.entries(start?.[0] || {}).map(([name, v]) => [name, kindOf(v)]);
  return Object.fromEntries(
    given.filter(([name]) => name && name !== 'id').map(([name, v]) => {
      const { kind } = shapeOf(v ?? 'text');
      if (!kind || ['list', 'records'].includes(kind)) say(name, t('Invalid data type for “{name}”: “{value}”', { name, value: shown(isObject(v) ? (v.kind ?? v.type) : v) }));
      return [name, { ...was?.[name], kind: kind && !['list', 'records'].includes(kind) ? kind : 'text' }];
    }),
  );
}

/** { name: field } as a project has them (made/data.js). was: those it has until now; say(where, text, level). */
export function dataFrom(raw, { was = {}, say }) {
  const all = Array.isArray(raw) ? raw.filter(isObject).map(({ name, ...one }) => [String(name), one]) : Object.entries(isObject(raw) ? raw : {});
  return Object.fromEntries(
    all.flatMap(([name, given]) => {
      const { kind, start } = shapeOf(given);
      if (!kind) {
        say(name, t('Invalid data type for “{name}”: “{value}”', { name, value: shown(isObject(given) ? (given.kind ?? given.type ?? given) : given) }));
        return [];
      }
      const more = isObject(given) ? given : {};
      const before = was[name]?.kind === kind ? was[name] : {};
      if (start != null && !fits[kind](start)) say(name, t('Invalid default value for “{name}”: “{value}”', { name, value: shown(start) }));
      const begins = start != null && fits[kind](start) ? start : structuredClone(KINDS.find((one) => one.kind === kind).start);
      const keep = keepNamed(more.keep ?? more.keeps) || 'person';
      const field = { ...before, kind, start: kind === 'records' ? withIds(begins) : begins, keep, daily: (more.daily === true && keep === 'person') || undefined, fields: kind === 'records' ? fieldsFrom(more.fields, begins, before.fields, say) : undefined };
      return [[name, Object.fromEntries(Object.entries(field).filter(([, v]) => v !== undefined))]];
    }),
  );
}
