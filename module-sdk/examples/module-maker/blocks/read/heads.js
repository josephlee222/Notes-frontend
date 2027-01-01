// How code says when something runs: when.pressed('add', (item) => …) and the others, each with the block "when …" for it. What they look like comes from the writers of those
// blocks, so a new one is known here by itself.
import { parse, textOf } from '../../code/parse.js';
import { BLOCKS } from '../catalogue.js';
import { readBlocks } from '../generate.js';
import { ANY, NUMBER } from '../types.js';
import { choicesOf, PLACE, signsOf, written } from './madeUp.js';

/** What may be given to the code under a block, by the names that blocks have for it. */
const NAMES = ['_', 'item', 'index', 'value', 'before'];
/** What code gets as the first thing, where blocks ask for it in another way. */
const ASKED = { opens: 'given()', noteChange: 'note()', newDay: 'today()' };

/** 5 * 60, or undefined where it is no number. */
export function numberIn(node) {
  if (node?.type === 'Literal' && typeof node.value === 'number') return node.value;
  if (node?.type !== 'BinaryExpression') return undefined;
  const [a, b] = [numberIn(node.left), numberIn(node.right)];
  return a === undefined || b === undefined ? undefined : { '*': a * b, '/': a / b, '+': a + b, '-': a - b }[node.operator];
}
const isWhen = (node) => node?.type === 'CallExpression' && node.callee.type === 'MemberExpression' && !node.callee.computed && node.callee.object.name === 'when';

let all = null;
/** [{ type, fields, what: 'pressed', args: ['$PART'], names: ['item', 'index'] }] */
function heads() {
  if (all) return all;
  all = [];
  for (const block of BLOCKS.filter((one) => one.is === 'when' && one.type !== 'function')) {
    for (const fields of choicesOf(block)) {
      const code = { type: 'code', id: 'c', fields: { CODE: `[${NAMES.join(', ')}]` } };
      const { expression } = parse(written({ type: block.type, id: 't', fields: { ...signsOf(block), ...fields }, next: { block: code } }, 'records')).tree.body.at(-1);
      const fn = expression.arguments.at(-1);
      all.push({ type: block.type, fields, what: expression.callee.property.name, args: expression.arguments.slice(0, -1).map((arg) => textOf(arg) ?? numberIn(arg)), names: fn.params.map((p) => p.name) });
    }
  }
  return all;
}

/**
 * What a statement at the top of a file says of when its code runs: { type, fields, what, names, asked, fn } or null. names: what blocks call what the code is given, in this
 * order; asked: what stands for the first of it where that has no name; fn: what runs, as it stands there.
 */
export function headOf(statement, file) {
  const call = statement?.type === 'ExpressionStatement' && statement.expression;
  if (!isWhen(call) || !call.arguments.length) return null;
  const given = call.arguments.slice(0, -1).map((arg) => textOf(arg) ?? numberIn(arg));
  const what = call.callee.property.name;
  let found = null;
  for (const head of heads()) {
    if (head.what !== what || head.args.length !== given.length) continue;
    const fields = { ...head.fields };
    const fits = head.args.every((arg, i) => {
      if (arg === PLACE) return given[i] === file;
      if (typeof arg === 'string') return typeof given[i] === 'string' && given[i] && (fields[arg.slice(1)] = given[i]);
      // (So many seconds, minutes or hours: the biggest that goes into it.)
      return given[i] >= 1 && given[i] % arg === 0 && (fields.N = given[i] / arg);
    });
    if (fits && (!found || fields.N < found.fields.N)) found = { ...head, fields };
  }
  return found && { ...found, asked: ASKED[what], fn: call.arguments.at(-1) };
}
/** Why such a statement has no block, as { why, given } for why.js: when.opens('book', …) is one of the screen “book”, and for when.every(0.5, …) there is none. Or null where it says nothing of the kind. */
export function headless({ type, expression: call }) {
  if (type !== 'ExpressionStatement' || !isWhen(call)) return null;
  const name = call.callee.property.name === 'opens' && call.arguments.length > 1 && textOf(call.arguments[0]);
  return name ? { why: 'screen', given: { name } } : { why: 'when', given: {} };
}
/** What the names are in this project: Map of name -> type. Only those that there are: outside of a list there is no item. */
export function typesOf({ type, fields, names }, { project, name }) {
  const code = { type: 'code', id: 'c', fields: { CODE: '1' } };
  const { reach } = readBlocks({ blocks: { blocks: [{ type, id: 't', fields, next: { block: code } }] } }, { project, name });
  const known = new Map((reach.get('c') || []).map((one) => [one.name, one.type]));
  return new Map(names.map((one) => [one, known.get(one) || (one === 'index' && known.has('item') ? NUMBER : one === '_' ? ANY : null)]).filter(([, type]) => type));
}
