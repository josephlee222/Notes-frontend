// A project as the files that an AI app reads and writes: module.json with what the module is and keeps, a file for how each screen looks and one for what it does. Only what says
// something: a part without what it has anyway, an icon by its name, code without imports. (The other way is read.js.)
import { PLACES, propsOf } from '../model/catalogue.js';
import { codeOf } from '../model/logic.js';
import { plainCode } from './code.js';
import { HEAD, SHARED } from './format.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const filled = (object) => Object.fromEntries(Object.entries(object).filter(([, v]) => v !== undefined));

/** A property as it is written, or undefined where it goes without saying. */
function valueOf(v, { kind, start }) {
  if (v === undefined) return start && kind === 'sum' ? '' : undefined; // (a new part has one)
  if (v === '') return start ? '' : undefined;
  if (kind === 'icon') return v.name;
  return ['choice', 'yesno', 'number', 'sum'].includes(kind) && v === (start ?? (kind === 'yesno' ? false : undefined)) ? undefined : v;
}
const partOf = ({ type, name, props, parts }) => filled({ type, name, ...Object.fromEntries(propsOf(type).map((prop) => [prop.key, valueOf(props[prop.key], prop)])), parts: parts?.map(partOf) });
const fieldOf = ({ kind, start, keep, daily, fields }) =>
  filled({
    kind,
    fields: fields && Object.fromEntries(Object.entries(fields).map(([name, one]) => [name, one.kind])),
    // (The ids that they get by themselves say nothing.)
    start: start == null || same(start, []) || start === '' ? undefined : kind === 'records' ? start.map(({ id, ...one }, i) => (id === `s${i + 1}` ? one : { id, ...one })) : start,
    keep: keep === 'person' ? undefined : keep,
    daily: daily || undefined,
  });

/** JSON on one line, as people write it: { "a": [1, 2] } */
function line(v) {
  if (Array.isArray(v)) return `[${v.map(line).join(', ')}]`;
  if (!v || typeof v !== 'object') return JSON.stringify(v);
  const all = Object.entries(v).map(([key, one]) => `${JSON.stringify(key)}: ${line(one)}`);
  return all.length ? `{ ${all.join(', ')} }` : '{}';
}
/** An object with each of its entries on a line of its own. */
const lines = (object, gap = '') => `{\n${Object.entries(object).map(([key, v]) => `${gap}  ${JSON.stringify(key)}: ${typeof v === 'function' ? v(`${gap}  `) : line(v)}`).join(',\n')}\n${gap}}`;
/** A part on one line, and those in it each on one below. */
function partLine(part, gap) {
  const { parts, ...rest } = part;
  if (!parts?.length) return line(part);
  return `${line(rest).slice(0, -2)}, "parts": ${partLines(parts, gap)} }`;
}
const partLines = (parts, gap) => (parts.length ? `[\n${parts.map((part) => `${gap}  ${partLine(part, `${gap}  `)}`).join(',\n')}\n${gap}]` : '[]');

const placeOf = (project) => ([id, { title, screens }]) => [id, title && title !== project.name ? { title, screens } : screens];
const headOf = (project) =>
  lines(
    filled({
      name: project.name,
      summary: project.summary,
      icon: project.icon?.name,
      color: project.color,
      language: project.language,
      places: Object.fromEntries(Object.entries(project.places).map(placeOf(project))),
      data: (gap) => lines(Object.fromEntries(Object.entries(project.data).map(([name, field]) => [name, fieldOf(field)])), gap),
      pictures: Object.keys(project.pictures).length ? Object.keys(project.pictures) : undefined,
    }),
  );
const screenOf = ({ title, parts, bar, search, searchHint, wide }) =>
  lines(
    filled({
      title,
      wide: wide || undefined,
      search,
      searchHint,
      bar: bar.length ? bar.map(({ name, icon, label, opens }) => filled({ name, icon: icon?.name, label, opens })) : undefined,
      parts: (gap) => partLines(parts.map(partOf), gap),
    }),
  );

/** { 'module.json': '…', 'main.json': '…', 'main.js': '…', … } */
export function filesOf(project) {
  const files = { [HEAD]: headOf(project) };
  const code = (name) => plainCode(codeOf(project, name).code).trim();
  if (code('shared')) files[SHARED] = code('shared');
  for (const name of PLACES.flatMap(({ id }) => project.places[id]?.screens || [])) {
    files[`${name}.json`] = screenOf(project.screens[name]);
    if (code(name)) files[`${name}.js`] = code(name);
  }
  for (const [name, text] of Object.entries(project.files)) files[name] = name.endsWith('.js') ? plainCode(text).trim() : text.trim();
  return files;
}
