// No field of any block becomes code but those of the two that are code: a module of blocks can only do what blocks do, whoever made it. model/from.js stands on that, and with it
// whether a module may be tried with somebody's real notes.
import { expect, it } from 'vitest';
import { inside, parse } from '../code/parse.js';
import { tidy } from '../model/project.js';
import { codeOf } from '../model/logic.js';
import { BLOCKS } from './catalogue.js';
import { b, project, savedAs } from './testing.js';

const TEXTS = ['evil()', '0;evil()', "x');evil();('", 'x");evil();("', 'x`);${evil()};(`', 'x\n;evil();//', "'+evil()+'", '*/evil();/*', 'a b=evil()', "x\\');evil();//", '${evil()}', '{evil()}', '{{evil()}}', "x\0');evil();//\0", 'x\u2028evil()', "item.constructor('evil()')()", '[].at.constructor("evil()")()'];
const NAMES = ['fetch', 'eval', 'globalThis', 'Function', 'importScripts', 'constructor', 'evil'];
const CODE = ['code', 'code_value'];
const P = project();

/** What a hostile text could have got into the code: one of these names that is called, or a way to make code of a text. (To be the name of something is no harm.) */
function found(tree) {
  const names = [];
  (function look(node) {
    if (['CallExpression', 'NewExpression', 'TaggedTemplateExpression'].includes(node.type)) {
      const called = node.callee || node.tag;
      const name = called.name ?? called.property?.name ?? called.property?.value;
      if (NAMES.includes(name)) names.push(name);
    }
    if (node.type === 'ImportExpression') names.push('import');
    inside(node).forEach(look);
  })(tree);
  return names;
}
/** The block with this text in one of its fields, or in all of them, and in all that is kept beside its fields. */
function hostile({ type, is, args = [], more = [] }, field, text) {
  const all = [...args, ...more.flatMap(([, some]) => some)];
  const fits = { data: 'books', part: 'add', screen: 'book', field: 'title', function: 'double' };
  const fields = Object.fromEntries(all.filter((arg) => arg.field).map((arg) => [arg.field, field === '*' || field === arg.field ? text : (fits[arg.pick] ?? arg.start ?? arg.options?.[0]?.[0] ?? 'x')]));
  if (field === '*') for (const name of ['VAR', 'NAME', 'NUM', 'TEXT', 'FIELD', 'OP', 'HOW', 'UNIT', 'N', 'DATA', 'USE', 'LOOK', 'PROP', 'PART', 'SCREEN', 'WHAT', 'KEY', 'IN0', 'IN1']) fields[name] = text;
  const inputs = {
    ...Object.fromEntries(all.filter((arg) => arg.input).map((arg) => [arg.input, { block: b('text', { TEXT: text }) }])),
    ...Object.fromEntries(all.filter((arg) => arg.body).map((arg) => [arg.body, { block: b('log') }])),
    [`FIELD_${text}`]: { block: b('number', { NUM: text }) },
    ARG0: { block: b('name', { USE: text }) },
  };
  const block = { type, id: text, fields, inputs, extraState: { items: 2, inputs: 2, elseif: 1, else: true, ...Object.fromEntries(['fields', 'params', 'given', 'names', 'args'].map((key) => [key, [text]])) }, icons: { comment: { text } } };
  const inner = is === 'value' ? b('log', { VALUE: block }) : block;
  return is === 'when' ? { ...block, next: { block: b('log') } } : { ...b('when_opens'), next: { block: inner } };
}
/** What gets through for these texts, one after the other, as it is after a project came in from elsewhere. */
function through(known, field, texts) {
  const { code } = codeOf(tidy({ ...P, logic: { main: { use: 'blocks', blocks: savedAs(...texts.map((text) => hostile(known, field, text))) } } }), 'main');
  const { tree } = parse(code);
  return tree ? found(tree) : [`can't be read: ${code.slice(0, 300)}`];
}

const fieldsOf = ({ args = [], more = [] }) => [...args, ...more.flatMap(([, some]) => some)].flatMap(({ field }) => field || []);

it.each([['texts that end what they are in', TEXTS], ['names of what can do harm', NAMES]])('%s stay what they are', (_, texts) => {
  const bad = [];
  for (const known of BLOCKS) {
    if (CODE.includes(known.type)) continue;
    for (const field of [...fieldsOf(known), '*']) {
      const names = through(known, field, texts);
      if (names.length) bad.push(`${known.type} ${field}: ${names.join(', ')}`);
    }
  }
  expect(bad).toEqual([]);
});
it('the two that are code let it through, so this would show it', () => {
  for (const type of CODE) expect(through(BLOCKS.find((known) => known.type === type), 'CODE', ['evil()'])).toEqual(['evil']);
});
