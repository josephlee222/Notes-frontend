// What blocks are made with from the tree of the code: which names there are at a place, what has to stay code, and what has to come before a block.
import { freeName } from '../../model/names.js';
import { made } from '../arrange.js';
import { some } from './nodes.js';
import { statementsFor } from './statements.js';
import { valuesFor } from './values.js';

/** A place in the code, to remember it by. */
export const placeOf = (at) => at.join('-');
/** A piece of the code as it stands by itself: without the room that its first line has before it. (A text over several lines would be another one without it.) */
function pieceOf(code, [from, to]) {
  const start = from + /^\s*/.exec(code.slice(from, to))[0].length;
  const text = code.slice(start, to).trimEnd();
  const room = /^[ \t]*/.exec(code.slice(code.lastIndexOf('\n', start - 1) + 1))[0].length;
  const isOver = (text.match(/`(?:[^`\\]|\\.)*`/gs) || []).some((one) => one.includes('\n'));
  return room && !isOver ? text.replace(new RegExp(`\\n[ \\t]{1,${room}}`, 'g'), '\n') : text;
}

/**
 * { stackOf(top) } gives the blocks for one of the tops of treeOf(code). functions: Map name -> { inputs }; kept: the places that have to stay code; texts: gets those that are
 * written in another way in the blocks, text -> { text, as: Map of what stood in a {…} -> what stands there now }.
 */
export function makeBlocks({ world, code, functions, kept, texts }) {
  let scopes = [];
  let before = null; // blocks that come before the one that is made
  const known = (name) => scopes.findLast((scope) => scope.has(name))?.get(name);
  const m = {
    world, functions, texts, errors: [],
    codeAt: (at) => pieceOf(code, at),
    isCode: (e) => !!e.at && kept.has(placeOf(e.at)),
    keepAsCode: (e) => void kept.add(placeOf(e.at)),
    look: (name) => known(name)?.one,
    idOf: (name) => ({ k: 'id', name, one: known(name).one, t: known(name).t || { kind: 'any' } }),
    know: (name, one, t) => void scopes.at(-1).set(name, { one, t }),
    inside(names, fn) {
      scopes.push(new Map(names.map(([name, one, t]) => [name, { one, t }])));
      const result = fn();
      scopes.pop();
      return result;
    },
    /** Something that is done: with what has to come before it, as { …, before }. */
    first(fn) {
      const was = before;
      before = [];
      const result = fn();
      const made = result && { ...result, before };
      before = was;
      return made;
    },
    alone(fn) {
      const was = before;
      before = null;
      const result = fn();
      before = was;
      return result;
    },
    tried(fn) {
      const many = before?.length;
      const result = fn();
      if (!result && before) before.length = many;
      return result;
    },
    keepFirst(name, piece) {
      if (!before) return null;
      const block = m.value(piece);
      const free = freeName(name, [...scopes.flatMap((scope) => [...scope.keys()]), ...Object.keys(world.project.data)]);
      if (!block) return null;
      before.push(made('remember', { VAR: free, VALUE: block }));
      m.know(free, { name: free }, piece.t);
      return free;
    },
  };
  valuesFor(m);
  statementsFor(m);

  return {
    stackOf(top) {
      const fields = top.k === 'when' ? top.head.fields : { NAME: top.name, ...Object.fromEntries(top.params.map((p, i) => [`IN${i}`, p.name])) };
      const head = { ...made(top.k === 'when' ? top.head.type : 'function', fields, top.params.length && top.k !== 'when' ? { extraState: { inputs: top.params.length } } : {}), at: top.at };
      if (m.isCode({ at: top.inner })) return [head, { ...made('code', { CODE: m.codeAt(top.inner) }), at: top.inner }];
      // (What gets its value later can be used from the start.)
      const late = new Map();
      some(top.body, (e) => e.one?.late && late.set(e.one.name, { one: e.one }) && false);
      scopes = [new Map([...top.params.filter((p) => !p.gone && p.one).map((p) => [p.name, { one: p.one, t: p.t }]), ...late])];
      return [head, ...m.stack(top.body)];
    },
  };
}
