// A field of the things in a list gets another name: in the parts that draw the list, in what it is sorted and counted by, in the screen that a thing opens, and in the
// translations of the words that it stands in. (Code says book.title, and nobody knows from outside what book is: that stays, see codeWith().)
import { renameIn } from '../made/expr.js';
import { kindOf, propsOf } from '../model/catalogue.js';
import { itemIn } from '../model/inLogic.js';
import { fieldsOf, listsOfParts, mapBlocks } from '../model/project.js';
import { withoutComments } from './uses.js';

const WORD = '[\\p{L}\\p{N}_$]';
const escape = (name) => name.replace(/[$]/g, '\\$&');
/** The name of the data that a sum gives the things of: sorted(books, 'title') -> books. */
const dataOf = (project, items) => {
  const fields = fieldsOf(project, items);
  return fields && Object.keys(project.data).find((name) => project.data[name].fields === fields || (project.data[name].kind === 'records' && !project.data[name].fields && new RegExp(`(?<!${WORD})${escape(name)}(?!${WORD})`, 'u').test(items)));
};

export function renameField(project, data, from, to) {
  if (from === to) return project;
  const path = (owner) => new RegExp(`(?<![\\p{L}\\p{N}_$.])(${owner}\\s*\\.\\s*)${escape(from)}(?!${WORD})`, 'gu');
  const quoted = new RegExp(`(,\\s*)(['"])${escape(from)}\\2`, 'gu');
  // What is different in a sum: where the thing is known by its fields (inside), where it was brought along (given), and by what something is counted.
  const inSum = (sum, { inside, given }) => {
    let now = inside ? renameIn(sum.replace(path('item'), `$1${to}`), from, to) : sum;
    if (given) now = now.replace(path('given'), `$1${to}`);
    return dataOf(project, now) === data ? now.replace(quoted, `$1$2${to}$2`) : now;
  };
  const inText = (text, where) => text.replace(/\{\{|\}\}|\{([^{}]*)\}/g, (all, sum) => (sum == null ? all : `{${inSum(sum, where)}}`));
  const texts = new Map(); // a text that changed -> how: its translations go the same way
  const change = (text, where) => {
    const now = inText(text, where);
    if (now !== text) texts.set(text, (t) => inText(t, where));
    return now;
  };

  // The screens that a thing of this list is taken to.
  const opened = new Set();
  const all = (parts) => parts.flatMap((p) => [p, ...all(p.parts || [])]);
  for (const { parts } of Object.values(project.screens)) for (const p of all(parts)) if (kindOf(p.type)?.repeats && p.props.opens && dataOf(project, p.props.items) === data) opened.add(p.props.opens);

  const draw = (parts, where) =>
    parts.map((part) => {
      const own = kindOf(part.type)?.repeats && dataOf(project, part.props.items) === data;
      const props = Object.fromEntries(
        Object.entries(part.props).map(([key, value]) => {
          const prop = propsOf(part.type).find((p) => p.key === key);
          const at = own && key === 'only' ? { ...where, inside: true } : where;
          if (prop?.kind === 'field') return [key, value === from && dataOf(project, part.props[prop.in]) === data ? to : value];
          if (prop?.kind === 'options' && Array.isArray(value)) return [key, value.map((v) => change(v, at))];
          if (typeof value !== 'string') return [key, value];
          if (['text', 'picture', 'label'].includes(prop?.kind)) return [key, change(value, at)];
          return [key, ['sum', 'yesSum', 'list', 'data'].includes(prop?.kind) ? inSum(value, at) : value];
        }),
      );
      // (A list in the list has things of its own.)
      const inside = own ? true : where.inside && !(kindOf(part.type)?.repeats && from in (fieldsOf(project, part.props.items) || {}));
      return { ...part, props, ...(part.parts && { parts: draw(part.parts, { ...where, inside }) }) };
    });
  const screens = Object.fromEntries(
    Object.entries(project.screens).map(([name, screen]) => {
      const where = { inside: false, given: opened.has(name) };
      return [name, { ...screen, title: change(screen.title || '', where), parts: draw(screen.parts, where) }];
    }),
  );
  // Words and sums in blocks: {title} is the thing's that was pressed, or whose turn it is.
  const lists = listsOfParts(project);
  const inFields = (screen) => (fields, list) => {
    const where = { inside: list === data, given: opened.has(screen) };
    return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, typeof value !== 'string' ? value : key === 'SUM' ? inSum(value, where) : key === 'TEXT' || key === 'ONE' ? change(value, where) : value]));
  };
  const logic = inBlocks(project, { data, from, to, lists, inFields });
  const words = Object.fromEntries(Object.entries(project.words).map(([l, list]) => [l, Object.fromEntries(Object.entries(list).map(([a, b]) => (texts.has(a) ? [texts.get(a)(a), texts.get(a)(b)] : [a, b])))]));
  return { ...project, screens, words, logic };
}
/** Blocks have the name in a field FIELD. Those that don't say which list they mean are changed, too, when no other one has a field of this name. */
function inBlocks(project, { data, from, to, lists, inFields }) {
  const other = Object.entries(project.data).some(([name, field]) => name !== data && field.kind === 'records' && from in (field.fields || {}));
  return Object.fromEntries(
    Object.entries(project.logic).map(([name, logic]) => [
      name,
      logic.blocks
        ? {
            ...logic,
            blocks: mapBlocks(logic.blocks, (block, list) => {
              if (!block.fields) return block;
              const { FIELD, DATA } = block.fields;
              if (block.type === 'add_thing' && DATA === data) return newThing(block, from, to);
              return { ...block, fields: { ...inFields(name)(block.fields, list), ...(FIELD === from && (DATA ? DATA === data : !other) && { FIELD: to }) } };
            }, itemIn(lists)),
          }
        : logic,
    ]),
  );
}

/** "Add to books": it has an input for each field (FIELD_title), and says in extraState which ones. */
const newThing = ({ inputs = {}, extraState, ...block }, from, to) => ({
  ...block,
  inputs: Object.fromEntries(Object.entries(inputs).map(([name, input]) => [name === `FIELD_${from}` ? `FIELD_${to}` : name, input])),
  ...(extraState && { extraState: { ...extraState, ...(extraState.fields && { fields: extraState.fields.map((one) => (one === from ? to : one)) }) } }),
});

/** The screens and files whose code seems to use a field of this name. */
export function codeWith(project, field) {
  const own = escape(field);
  const pattern = new RegExp(`\\.\\s*${own}(?!${WORD})|(?<!${WORD})${own}\\s*:|(['"])${own}\\1|\\{[^{}]*(?<!${WORD})${own}(?!${WORD})[^{}]*\\}`, 'u');
  const code = [...Object.entries(project.logic).filter(([, l]) => l.use === 'code').map(([name, l]) => [name, l.text]), ...Object.entries(project.files).filter(([name]) => name.endsWith('.js'))];
  return code.filter(([, text]) => pattern.test(withoutComments(text))).map(([name]) => name);
}

/**
 * What the dialog made of a piece of data, in one go. was: its name until now, nothing for a new one; field: { kind, start, keep, daily }; fields: of the things in a list,
 * [{ name, kind, was }].
 */
export function fieldsObject(fields, before = {}) {
  return Object.fromEntries(fields.map(({ name, kind, was }) => [name, { ...before[was], kind }]));
}
