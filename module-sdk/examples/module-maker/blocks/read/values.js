// Blocks for values: a piece of the tree of the code (tree.js) as the block that says the same. Most are found by what their writers write (patterns.js), the rest is here. What no
// block can say becomes “code”, and so does what was tried and came out as something else (index.js).
import { holes } from '../../made/expr.js';
import { made } from '../arrange.js';
import { argsOf } from '../catalogue.js';
import { isCall, isData, isLit, isSure, kindOf, methodOf, plus } from './nodes.js';
import { blocksLike } from './patterns.js';
import { wordsFor } from './words.js';

const DAY = /^\d{4}-\d\d-\d\d$/;
/** A block, or null where one of its gaps couldn't be filled. */
export const filled = (type, all, more) => (Object.values(all).includes(null) ? null : made(type, all, more));
/** Values one after the other, as the gaps of a block that grows: { ITEM0: …, ITEM1: … } */
const numbered = (name, blocks) => Object.fromEntries(blocks.map((block, i) => [`${name}${i}`, block]));

/**
 * Adds value(piece, what belongs in the gap) to what blocks are made with. m has:
 *   world, code       the project and the file, and the text that the tree is of
 *   isCode(piece)     whether this has to stay code         codeAt(at)   how it is written there
 *   look(name)        what has this name here               idOf(name)   the same as a piece of the tree
 *   inside(names, fn) where these names are known, too      alone(fn)    where nothing can be done first
 *   keepFirst(name, piece)   keeps it in a block of its own before this one and gives its name, or null      tried(fn)    what was to come first goes again, when this gives null
 *   functions         of the person's own, by their names    errors       the names for what went wrong, around this
 */
export function valuesFor(m) {
  wordsFor(m);

  m.value = (e, is = 'any') => {
    if (e.extra && !m.isCode(e)) {
      // (What the writers add by themselves.)
      if (e.k === 'soft' || e.k === 'or') return m.value(e.a, is);
      if (e.k === 'text') return m.value(e.parts[0], is);
    }
    const block = !m.isCode(e) && ((is === 'number' && asNumber(e)) || m.tried(() => byHand(e, is)) || like(e));
    return (block && !(e.at && isOnlyCode(block)) && block) || asCode(e);
  };
  /** A block that has nothing but code in it says no more than that code. */
  const isOnlyCode = ({ inputs }) => !!inputs && Object.values(inputs).every(({ block }) => block.type === 'code_value');
  const asCode = (e) => (e.at ? { ...made('code_value', { CODE: m.codeAt(e.at) }), at: e.at } : null);
  /** number(x), where a number is wanted: that comes by itself for what may be none. */
  function asNumber(e) {
    if (!isCall(e, 'number') || e.args.length !== 1 || (e.args[0].t?.kind === 'number' && isSure(e.args[0]))) return null;
    const block = m.value(e.args[0]);
    return block && block.type !== 'code_value' ? block : null;
  }

  /** What the writers of the blocks have a pattern for. */
  function like(e) {
    for (const one of blocksLike(e)) {
      // (A field of any other thing is none of a note.)
      if (e.k === 'get' && kindOf(e.from) !== 'note' && one.gaps.some(([a, is]) => a.is === 'note' && is === e.from)) continue;
      const block = m.tried(() => m.fill(one));
      if (block) return block;
    }
    return null;
  }
  /** A block that was found, with what belongs in its gaps; null where that can't be. */
  m.fill = ({ block, fields, gaps, left }) => {
    const { data } = m.world.project;
    if (argsOf(block).some((a) => a.pick === 'data' && a.of && !a.of.includes(data[fields[a.field]]?.kind))) return null;
    const all = { ...fields };
    for (const [a, e] of gaps) all[a.input] = m.value(e, a.is);
    // (Where nothing was said, nothing is said: what a gap has in it at first would be there.)
    for (const a of left) if (a.start?.fields?.TEXT) all[a.input] = made('text', { TEXT: '' });
    return filled(block.type, all);
  };

  function byHand(e, is) {
    switch (e.k) {
      case 'lit':
        return literal(e.v, is);
      case 'id':
        return e.one && m.look(e.one.name) === e.one ? made('name', { USE: e.one.name }) : null;
      case 'words': {
        const TEXT = m.words(e);
        return TEXT == null ? null : made('words', { TEXT });
      }
      case 'text':
        return filled('join', numbered('ITEM', e.parts.map((one) => m.value(one))), { extraState: { items: e.parts.length } });
      case 'arr':
        return filled('list', numbered('ITEM', e.items.map((one) => m.value(one))), { extraState: { items: e.items.length } });
      case 'none':
        return filled('compare', { A: m.value(e.a), OP: '=', B: made('nothing') });
      case 'not':
        return e.a.k === 'none' ? filled('compare', { A: m.value(e.a.a), OP: '!=', B: made('nothing') }) : null;
      case 'get':
        if (isData(e)) return made('data', { DATA: e.key.v });
        // (Lists count from 0, and blocks from 1.)
        return e.key.k !== 'lit' || (Number.isInteger(e.key.v) && e.key.v >= 0) ? filled('at', { LIST: m.value(e.from, 'list'), N: m.value(plus(e.key, 1), 'number') }) : null;
      case 'bin':
        // (Of two that nobody knows, nobody knows what this does with them, and so its writer can't show it.)
        return e.op === '+' ? filled('maths', { A: m.value(e.a, 'number'), OP: '+', B: m.value(e.b, 'number') }) : null;
      case 'await':
        return e.a.fn?.own ? result(e.a) : null;
      case 'call':
        return called(e);
      default:
        return null;
    }
  }
  function literal(v, is) {
    if (v == null) return made('nothing');
    if (typeof v === 'number') return Number.isFinite(v) ? made('number', { NUM: v }) : null;
    if (typeof v === 'boolean') return made('yes_no', { YES: String(v) });
    if (is === 'day' && DAY.test(v)) return made('day', { DAY: v });
    // (In a text block, {…} would be worked out.)
    return holes(v).length ? null : made('text', { TEXT: v });
  }
  function called(e) {
    if (e.fn.own) return result(e);
    if (isCall(e, 'trouble') && m.errors.at(-1) && e.args[0]?.one === m.errors.at(-1)) return made('went_wrong');
    if (isCall(e, 'tn')) return several(e);
    const fn = methodOf(e) === 'filter' && e.args[0];
    if (fn?.k !== 'fn' || fn.params.length !== 1 || !fn.params[0].one || !fn.v) return null;
    const { one, name, t } = fn.params[0];
    return filled('filter', { VAR: name, LIST: m.value(e.fn.from, 'list'), TEST: m.inside([[name, one, t]], () => m.alone(() => m.value(fn.v, 'yesno'))) });
  }
  const result = (e) => filled('result', { NAME: e.fn.name, ...m.given(e) }, { extraState: { inputs: m.inputsOf(e) } });
  /** What one of the person's own functions is called with. */
  m.given = (e) => numbered('ARG', e.args.map((one) => m.value(one)));
  m.inputsOf = (e) => e.args.map((_, i) => m.functions.get(e.fn.name)?.inputs[i] || `value${i + 1}`);
  function several(e) {
    const [n, one, more, ...rest] = e.args;
    if (rest.length || one?.k !== 'words' || more?.k !== 'words') return null;
    const isN = (is) => is === n;
    const own = [one, more].map((words) => m.words(words, words.given.some(([name, is]) => name === 'n' && isN(is)) ? ['n'] : []));
    return own.includes(null) || isLit(n, null) ? null : filled('several', { N: m.value(n, 'number'), ONE: own[0], TEXT: own[1] });
  }
}
