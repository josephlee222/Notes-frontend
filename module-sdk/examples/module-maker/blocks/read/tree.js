// Code as a small tree of what it means, in which two ways to write the same are one: x = x + 1 and x += 1, [...list, a] and push(a), list.find((one) => one.id === a) and
// find(list, 'id', a). What a value is (number, text, list …) is known from the data of the project and from where names come from, as much of what means the same hangs on
// it: 1 + 1 isn't '1' + '1'. same.js compares two of these, the rest of this folder makes blocks from one.
//
// Every piece is { k: what it is, …, at: [from, to] in the code, t: its type }:
//   values      lit v · id name, one: what it stands for, kit or own (a function) · text parts · words text, given, bits · get from, key, opt · call fn, args · await a · new fn, args
//               cond test, a, b · and a, b · or a, b · soft a, b (??) · not a · none a (== null) · neg a · bin op, a, b · obj entries · arr items · copy a ([...a]) · fn params, v or body
//   statements  let one, name, v · set to, op ('=' or '+='), v · if parts [{ test, body }], last · times n, body · count one, name, from, to, down, body · each one, name, list, copy, body
//               while test, body · leave how · return v · try body, one, other · do e
//   js          anything else, with its type and its parts: it stays code, but it can still be compared
import { parse, walk } from '../../code/parse.js';
import { allParts } from '../../model/project.js';
import { ANY } from '../types.js';
import { headOf, typesOf } from './heads.js';
import { linesOf } from './lines.js';
import { meansOf } from './means.js';
import { scopesOf } from './scopes.js';

const isFunction = (node) => /Function/.test(node?.type);
/** What is the same for both sides of a comparison only counts as known when it always is: a name that is now a number and now a text is neither. */
const ROUNDS = 5;

/**
 * { tops: [{ k: 'when', head, params, body, at, inner, leads: whether a screen opens once it is done } or { k: 'function', name, params, body, at, inner }] }, or { error }. inner: where its lines are in the code. world: { project, name, functions: Map of what is made by the person
 * -> { async } }, for a file with the names that blocks have (names.js).
 */
export function treeOf(code, world) {
  const { tree, error } = parse(code);
  if (error) return { error };
  const { of, made } = scopesOf(tree);
  made.forEach((one, i) => (one.number = i));
  const mixed = new Set();
  const asked = new Set(); // where a text is made a number, and somebody asks whether it was one
  for (let round = 0; ; round++) {
    const types = new Map();
    let changed = false;
    const c = {
      world,
      of: (node) => of.get(node),
      typeOf: (one) => (mixed.has(one) ? ANY : types.get(one) || ANY),
      setType(one, t) {
        const was = types.get(one);
        if (!was || !one.sets) return void types.set(one, t);
        if (was.kind !== t.kind && !mixed.has(one)) {
          mixed.add(one);
          changed = true;
        } else if (t.loose != null) types.set(one, { ...was, loose: t.loose });
      },
      asked,
      ask(at) {
        changed ||= !asked.has(at);
        asked.add(at);
      },
      waits: (node) => waitsIn(node),
      asksForNumbers: /\bis(?:NaN|Finite|Integer)\b/.test(code),
    };
    meansOf(c);
    linesOf(c);
    const tops = tree.body.map((node) => topOf(c, node)).filter(Boolean);
    if (!changed || round > ROUNDS) return { tops };
  }
}
/** Whether something in here is waited for, without what other functions in it wait for. */
function waitsIn(node) {
  let found = false;
  walk(node, (one) => {
    if (isFunction(one) && one !== node) return false;
    found ||= one.type === 'AwaitExpression' || (one.type === 'ForOfStatement' && one.await);
    return !found;
  });
  return found;
}

/** Where the lines of a function are in the code. */
const innerOf = ({ body }) => (body.type === 'BlockStatement' ? [body.start + 1, body.end - 1] : [body.start, body.end]);

function topOf(c, statement) {
  const { project, name } = c.world;
  const at = [statement.start, statement.end];
  if (statement.type === 'ImportDeclaration' || statement.type === 'EmptyStatement') return null;
  const node = statement.type === 'ExportNamedDeclaration' && statement.declaration ? statement.declaration : statement;
  const arrow = node.type === 'VariableDeclaration' && node.declarations.length === 1 && isFunction(node.declarations[0].init) ? node.declarations[0] : null;
  if (node.type === 'FunctionDeclaration' || arrow) {
    const fn = arrow ? arrow.init : node;
    const one = (arrow || node).id;
    return { k: 'function', name: one.name, params: fn.params.map((p) => paramOf(c, p, ANY)), body: c.bodyOf(fn, true), waits: c.waits(fn.body), at, inner: innerOf(fn) };
  }
  const head = headOf(node, name);
  if (!head || !isFunction(head.fn)) return { k: 'js', at };
  const types = typesOf(head, { project, name });
  const leads = head.what === 'pressed' && Object.values(project.screens).some(({ parts, bar }) => [...allParts(parts), ...bar].some((part) => part.name === head.fields.PART && (part.opens || part.props?.opens)));
  return { k: 'when', head, leads, params: head.fn.params.map((p, i) => paramOf(c, p, types.get(head.names[i]), head.names[i])), body: c.bodyOf(head.fn, false), waits: c.waits(head.fn.body), at, inner: innerOf(head.fn) };
}
/** gone: blocks have nothing of that kind here. */
function paramOf(c, node, t, name) {
  const one = c.of(node);
  if (one) c.setType(one, t || ANY);
  return { k: 'id', name: node.name, one, t: t || ANY, ...(!t && { gone: true }), ...(name && { as: name }) };
}
