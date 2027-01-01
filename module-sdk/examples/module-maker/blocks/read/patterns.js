// The code that each kind of block becomes, as trees with signs where its fields and gaps are: what a piece of code is compared with to find the block for it. They come from the
// writers of the blocks (write/*.js), so a new block is found by itself as soon as it can be written. Those that hold other blocks, give a name or grow are made by hand, in
// values.js and statements.js.
import { argsOf, BLOCKS } from '../catalogue.js';
import { choicesOf, KINDS, madeUp, PLACE, product, signsOf, written } from './madeUp.js';
import { BESIDE, each, isCall, isData, isLit } from './nodes.js';
import { fresh, lines, value } from './same.js';
import { treeOf } from './tree.js';

/** Whether nothing but the code of its writer is needed to know a block again. */
const isPlain = (block) => block.is !== 'when' && !block.grows && !argsOf(block).some((a) => a.body || a.pick === 'name' || (a.write && !a.time));
const hole = (input) => ({ type: 'code_value', id: input, fields: { CODE: `$_${input}` } });
/** What is put into a gap once more, as a writer writes something else for what it knows more of: data of the made-up project, a day that is surely one, a note that has its text with it. */
const KNOWN = { list: ['$things'], day: ['$day', 'today'], text: ['$text'], note: ['note_beside'] };
/** What else it can stand for then, where that isn't anything. */
const ONLY = { $text: (e) => e.k === 'lit', note_beside: (e) => isCall(e, 'note') };
const inGap = (is, id) => (['today', 'note_beside'].includes(is) ? { type: is, id } : is === '$text' ? { type: 'text', id, fields: { TEXT: is } } : { type: 'data', id, fields: { DATA: is } });

/** What a piece of code is looked up by: most patterns can't be it. */
function keyOf(e) {
  if (Array.isArray(e)) return keyOf(e[0]);
  if (e.k === 'do' || e.k === 'let') return `${e.k} ${keyOf(e.e || e.v || { k: '' })}`;
  if (e.k === 'await') return keyOf(e.a);
  if (e.k === 'call') return `call ${e.fn.k === 'get' ? `.${e.fn.key.v}` : e.fn.name}`;
  if (e.k === 'bin') return `bin ${e.op}`;
  return e.k;
}
/** How much of it is said: the one that says most is tried first. */
function weigh(tree) {
  let sum = 0;
  each(tree, (e) => void (sum += e.k === 'id' && e.name.startsWith('$_') ? 0 : e.k === 'lit' && /^\$[A-Z]/.test(e.v) ? 0.2 : 1));
  return sum;
}
/** With its sign again, where something known was put into a gap. */
function withSigns(e, signs) {
  if (Array.isArray(e)) return e.map((one) => withSigns(one, signs));
  if (!e || typeof e !== 'object') return e;
  const is = isData(e) ? e.key.v : isCall(e, 'today') ? 'today' : isCall(e, 'note') ? 'note_beside' : isLit(e, '$text') && '$text';
  if (is && signs.has(is)) return { k: 'id', name: signs.get(is), only: ONLY[is] };
  return Object.fromEntries(Object.entries(e).map(([key, one]) => [key, key === 'one' || BESIDE.has(key) ? one : withSigns(one, signs)]));
}

/** All ways in which a block can be filled: [{ kind: of the data it is for, fields: its choices, given: the gaps that have something in them, known: with which of KNOWN }] */
function waysOf(block) {
  const args = argsOf(block);
  const gaps = args.filter((a) => a.input);
  const kinds = args.find((a) => a.pick === 'data')?.of || (args.some((a) => a.pick === 'data') ? KINDS : ['text']);
  const filled = product(gaps.map((a) => (a.optional ? [true, false] : [true]))).map((are) => gaps.filter((a, i) => are[i]));
  return product([kinds, choicesOf(block), filled, [-1, 0, 1]]).map(([kind, fields, given, known]) => ({ kind, fields, given, known })).filter(({ given, known }) => known < 0 || given.some((a) => KNOWN[a.is]?.[known]));
}
/** What a block becomes when it is filled like this, as a tree with signs; null when it is nothing of its own. */
function treeFor(block, { kind, fields, given, known }) {
  const signs = new Map();
  const inputs = given.map((a) => {
    const is = KNOWN[a.is]?.[known];
    if (!is || signs.has(is)) return [a.input, { block: hole(a.input) }];
    signs.set(is, `$_${a.input}`);
    return [a.input, { block: inGap(is, a.input) }];
  });
  const one = { type: block.type, id: 'x', fields: { ...signsOf(block), ...fields }, inputs: Object.fromEntries(inputs) };
  const isValue = block.is === 'value';
  const under = isValue ? { type: 'log', id: 'w', inputs: { VALUE: { block: one } } } : one;
  const code = written({ type: 'when_pressed', id: 't', fields: { PART: '$' }, next: { block: under } }, kind);
  const body = treeOf(code, { project: madeUp(kind), name: PLACE, functions: new Map() }).tops?.[0]?.body;
  if (!body?.length || (isValue && body.length > 1)) return null;
  return withSigns(isValue ? body[0].e.args[0] : body, signs);
}

let made = null;
/** What it is looked up by -> [{ block, fields, given, tree, weight }], the one that says most first. */
function patterns() {
  if (made) return made;
  made = new Map();
  for (const block of BLOCKS.filter(isPlain)) {
    const seen = new Set();
    for (const way of waysOf(block)) {
      const tree = treeFor(block, way);
      if (!tree) continue;
      const sign = JSON.stringify(tree, (key, v) => (key === 'one' || BESIDE.has(key) ? undefined : v));
      // (More or less than 0 is what the block that compares says, too.)
      const isComparison = block.type !== 'compare' && tree.k === 'bin' && tree.a.name?.startsWith('$_') && tree.b.k === 'lit';
      if (seen.has(sign) || isComparison) continue;
      seen.add(sign);
      const key = keyOf(tree);
      made.set(key, [...(made.get(key) || []), { block, fields: way.fields, given: way.given, tree, weight: weigh(tree) }]);
    }
  }
  for (const list of made.values()) list.sort((a, b) => b.weight - a.weight);
  return made;
}

/**
 * The blocks that could be this, a value or the lines that begin here: [{ block, fields, gaps: [[gap, the piece of the code that belongs in it]], left: gaps that stay empty,
 * many: how many lines it is }], the one that says most first.
 */
export function blocksLike(e) {
  const isLines = Array.isArray(e);
  const found = [];
  for (const { block, fields, given, tree } of patterns().get(keyOf(e)) || []) {
    if ((block.is === 'value') === isLines || (isLines && tree.length > e.length)) continue;
    const env = fresh(true);
    if (!(isLines ? lines(tree, e.slice(0, tree.length), env) : value(tree, e, env))) continue;
    const args = argsOf(block);
    const picks = args.filter((a) => a.pick || a.time).map((a) => [a.field, env.holes.get(`$${a.field}`)]);
    const gaps = given.map((a) => [a, env.holes.get(`$_${a.input}`)]);
    if ([...picks, ...gaps].some(([, is]) => is === undefined)) continue;
    found.push({ block, fields: { ...fields, ...Object.fromEntries(picks) }, gaps, left: args.filter((a) => a.input && !given.includes(a)), many: isLines ? tree.length : 1 });
  }
  return found;
}
/** Every kind of block that is found in this way. */
export const kindsFound = () => new Set([...patterns().values()].flat().map(({ block }) => block.type));
