// What is called, in the tree: methods of lists and texts as the functions of the kit that do the same, and the functions of the kit with what they take for granted.
import { ANY, givenOf, listOf, NOTE, NUMBER, TEXT, valueOf, YESNO } from '../types.js';
import { asNumber, call, empty, get, isCall, isId, isList, isLit, isPlain, isPure, isSure, isText, kindOf, lit, not, number, numberOf, sameTree, test, uses } from './nodes.js';
import { SAYS, wordsOf } from './says.js';

const plain = (from, name, args, t = ANY) => ({ k: 'call', fn: get(from, lit(name)), args, t });
const isWhole = (e) => e?.k === 'lit' && Number.isInteger(e.v) && e.v >= 0;
/** Whether two values of these types are the same when they are written the same. */
const alike = (a, b) => (isPlain(a) || a?.kind === 'any') && (isPlain(b) || b?.kind === 'any') && (a.kind === b.kind || a.kind === 'any' || b.kind === 'any' || (['text', 'day'].includes(a.kind) && ['text', 'day'].includes(b.kind)));

/** (one) => one.done === x, as { field, value, other: for !== }; else null. (An answer that wasn't given is null, which is the same as an empty text to the kit.) */
function byField(fn) {
  const one = fn?.k === 'fn' && fn.params.length === 1 && fn.params[0].one;
  if (!one || !fn.v) return null;
  const fieldOf = (e) => (e?.k === 'get' && isId(e.from, one) && e.key.k === 'lit' && typeof e.key.v === 'string' ? e.key.v : null);
  const { v } = fn;
  if (fieldOf(v) && kindOf(v) === 'yesno') return { field: fieldOf(v), value: lit(true) };
  if (v.k === 'not' && fieldOf(v.a) && kindOf(v.a) === 'yesno') return { field: fieldOf(v.a), value: lit(false) };
  if (v.k !== 'bin' || (v.op !== '===' && v.op !== '!==')) return null;
  const [it, other] = fieldOf(v.a) ? [v.a, v.b] : [v.b, v.a];
  return fieldOf(it) && !uses(other, one) && isPure(other) && !other.t?.full && alike(it.t, other.t) ? { field: fieldOf(it), value: other, other: v.op === '!==' } : null;
}
/** (total, one) => total + one.pages: { field }, field null for the numbers themselves. */
function adds(fn) {
  const [total, one] = fn?.k === 'fn' && fn.v?.k === 'bin' && fn.v.op === '+' ? fn.params.map((p) => p.one) : [];
  if (!total || !one || !isId(fn.v.a, total) || kindOf(fn.v.b) !== 'number') return null;
  const { b } = fn.v;
  if (isId(b, one)) return { field: null };
  return b.k === 'get' && isId(b.from, one) && b.key.k === 'lit' ? { field: b.key.v } : null;
}
const where = (list, by) => call('where', [list, lit(by.field), by.value], list.t);
const filter = (list, fn) => plain(list, 'filter', [fn], list.t);
/** Those of a list for which this is so. */
function those(list, fn) {
  const by = byField(fn);
  return by && !by.other ? where(list, by) : filter(list, fn);
}

/** from.name(…args) */
export function methodOf(c, from, name, args) {
  const [a, b] = args;
  const many = args.length;
  const isFn = a?.k === 'fn' && a.v && many === 1;
  if (from.k === 'id' && !from.one && !from.kit) {
    if (from.name === 'Math' && many === 1 && ['round', 'floor', 'ceil', 'abs'].includes(name)) return call(name, [asNumber(a)], numberOf(a));
    if (from.name === 'Math' && many === 2 && ['min', 'max'].includes(name) && args.every((one) => one.k !== 'js')) return call(name, args.map(asNumber), numberOf(a, b));
    if (from.name === 'Number' && a?.t?.loose) c.ask(a.t.loose);
    return plain(from, name, args, ['Math', 'Date'].includes(from.name) ? NUMBER : from.name === 'Number' && name === 'isInteger' ? YESNO : ANY);
  }
  switch (name) {
    case 'trim': case 'toUpperCase': case 'toLowerCase':
      if (!many && !isList(from)) return call({ trim: 'trim', toUpperCase: 'upper', toLowerCase: 'lower' }[name], [from]);
      break;
    case 'includes':
      if (many !== 1) break;
      if (isList(from) && alike(from.t.of, a.t) && (from.t.of.kind !== 'any' || kindOf(a) !== 'any')) return call('contains', [from, a]);
      // (contains() doesn't look at capitals.)
      if (isCall(from, 'lower') && (isCall(a, 'lower') || (a.k === 'lit' && a.v === String(a.v).toLowerCase()))) return call('contains', [from.args[0], isCall(a, 'lower') ? a.args[0] : a]);
      break;
    case 'join':
      if (many < 2 && !isText(from)) return call('join', [from, a || lit(',')]);
      break;
    case 'replaceAll':
      if (many === 2 && isText(a) && (b.k !== 'lit' || !/\$/.test(b.v)) && b.k !== 'fn') return call('replace', [from, a, b]);
      break;
    case 'slice':
      if (isList(from) && many === 1 && a.k === 'lit' && a.v < 0) return call('lastOf', [from, lit(-a.v)]);
      if (isText(from) && many === 2 && isWhole(a) && isWhole(b) && b.v > a.v) return call('letters', [from, lit(a.v + 1), b]);
      break;
    case 'at':
      if (isList(from) && isLit(a, -1)) return call('last', [from]);
      break;
    case 'filter':
      if (isFn) return those(from, a);
      break;
    case 'find': {
      if (!isFn) break;
      const by = byField(a);
      return by && !by.other ? call('find', [from, lit(by.field), by.value]) : call('first', [filter(from, a)]);
    }
    case 'some':
      if (isFn) return not(call('empty', [those(from, a)]));
      break;
    case 'every':
      if (isFn) return call('empty', [those(from, { ...a, v: not(a.v) })]);
      break;
    case 'reduce': {
      const by = isLit(b, 0) && adds(a);
      if (by) return call('sum', [from, ...(by.field ? [lit(by.field)] : [])]);
      break;
    }
    default:
  }
  // What a text has to be there for.
  if (from.k === 'text' && from.parts.length === 1) return plain({ ...from, extra: true }, name, args, ['startsWith', 'endsWith'].includes(name) ? YESNO : TEXT);
  return plain(from, name, args, typeOfMethod(c, from, name, a));
}
const ANSWERS = { list: { kind: 'any', fields: { notes: listOf(NOTE), total: NUMBER } }, create: NOTE, get: NOTE, update: NOTE, change: NOTE };
function typeOfMethod(c, from, name, a) {
  if (from.kit && from.name === 'notes') return ANSWERS[name] || ANY;
  if (from.kit && from.name === 'labels') return listOf();
  if (['startsWith', 'endsWith', 'includes'].includes(name)) return YESNO;
  if (['toFixed', 'toString', 'padStart', 'padEnd', 'toLocaleString', 'toISOString', 'repeat', 'charAt'].includes(name)) return TEXT;
  if (['indexOf', 'findIndex', 'push', 'unshift', 'lastIndexOf'].includes(name)) return NUMBER;
  if (isText(from) && ['slice', 'substring', 'replace', 'concat'].includes(name)) return TEXT;
  if (name === 'split') return listOf(TEXT);
  if (name === 'map') return listOf(a?.v?.t || ANY);
  if (isList(from) && ['filter', 'slice', 'sort', 'reverse', 'concat', 'toSorted', 'toReversed', 'splice'].includes(name)) return from.t;
  return isList(from) && ['find', 'pop', 'shift', 'at'].includes(name) ? { ...from.t.of, maybe: true } : ANY;
}
/** What the callback of a method of a list is called with. */
export const givenTo = (from, name) => (name === 'reduce' ? [from.t.of?.kind === 'number' || from.t.of?.kind === 'thing' ? NUMBER : ANY, from.t?.of || ANY, NUMBER] : [from.t?.of || ANY, NUMBER]);

/** Words where they are written out, or what they come from. */
const words = (c, e, given) => (e?.k === 'lit' && typeof e.v === 'string' ? wordsOf(c, e.v, given) : e);
/** What stands in { … } behind what is said: [what belongs to the function, what goes with the words]. */
function beside(name, object) {
  const all = object?.k === 'obj' ? object.entries : [];
  return [all.filter(([key]) => SAYS[name].includes(key)), all.filter(([key]) => !SAYS[name].includes(key))];
}
const IN = ['text', 'ok', 'label', 'hint']; // (words beside the words)
/** What is there without it, too. */
const isUsual = (name, key, v) => (name === 'confirm' && key === 'danger' && isLit(v, false)) || (name === 'ask' && ((key === 'value' && isLit(v, '')) || (key === 'ok' && v.text === 'OK')));

/** A function of the kit. */
export function kitCall(c, name, args) {
  const [a, b, d] = args;
  const many = args.length;
  const { project, name: file } = c.world;
  switch (name) {
    case 't':
      if (many && a.k === 'lit' && (!b || b.k === 'obj')) return words(c, a, b?.entries);
      break;
    case 'toast': case 'confirm': case 'ask': {
      if (!many || (b && b.k !== 'obj')) break;
      const [its, given] = beside(name, b);
      const more = its.map(([key, v]) => [key, IN.includes(key) ? words(c, v, name === 'confirm' && key === 'text' ? given : []) : key === 'undo' && v.k === 'fn' ? c.asLines(v) : v]).filter(([key, v]) => !isUsual(name, key, v));
      if (a.k !== 'lit' && given.length) break;
      if (name === 'confirm' && !more.some(([key]) => key === 'ok')) more.push(['ok', wordsOf(c, 'OK')]);
      return call(name, [words(c, a, given), ...(more.length ? [{ k: 'obj', entries: more, t: ANY }] : [])], name === 'confirm' ? YESNO : name === 'ask' ? { ...TEXT, maybe: true, full: true } : ANY);
    }
    case 'tell':
      return call(name, args.map((one) => words(c, one)));
    case 'choose':
      return call(name, [words(c, a), ...(b ? [b.k === 'arr' ? { ...b, items: b.items.map((one) => words(c, one)) } : b] : [])], { ...(b?.t?.of || ANY), maybe: true, full: true });
    case 'tn':
      if (many > 2 && b.k === 'lit' && d.k === 'lit' && (!args[3] || args[3].k === 'obj')) {
        const given = [['n', a], ...(args[3]?.entries || [])];
        return call(name, [asNumber(a), words(c, b, given), words(c, d, given)], TEXT);
      }
      break;
    case 'count':
      if (many > 1) return call(name, [kitCall(c, 'where', args)]);
      break;
    case 'length':
      if (many === 1 && isList(a)) return call('count', args);
      break;
    case 'empty':
      if (many === 1) return empty(a);
      break;
    case 'number':
      if (many === 1) return number(a);
      break;
    case 'where': case 'find':
      if (many === 2 && b.k === 'lit' && a.t?.of?.fields?.[b.v]?.kind === 'yesno') return { ...call(name, [...args, lit(true)]), way: 'kit' };
      return { ...call(name, args), way: 'kit' };
    case 'sorted':
      if (many === 3 && isLit(d, false)) return call(name, [a, b]);
      break;
    case 'round':
      if (many === 2 && isLit(b, 0)) return call(name, [asNumber(a)]);
      break;
    case 'split':
      if (many === 2 && isLit(b, '\n')) return call(name, [a]);
      break;
    case 'weekday': case 'weekdayNumber':
      if (!many) return call(name, [call('today', [])], name === 'weekday' ? TEXT : NUMBER);
      break;
    case 'given':
      return call(name, args, { ...givenOf(project, file), maybe: true });
    case 'note':
      return call(name, args, { ...NOTE, maybe: true });
    case 'screen':
      return call(name, args, TEXT);
    case 'context':
      return call(name, args, { kind: 'any', fields: { code: TEXT } });
    case 'part': {
      const part = a?.k === 'lit' ? a.v : '';
      return call(name, args, { kind: 'any', fields: { value: valueOf(project, part) } });
    }
    default:
  }
  return call(name, args.map(asNumber));
}
/** String(x), Number(x) and the like. */
export function plainCall(c, n, fn, args) {
  const [a] = args;
  if (fn.k === 'id' && !fn.one && !fn.own && args.length === 1) {
    if (fn.name === 'String') return isText(a) && isSure(a) ? a : { k: 'text', parts: [a.k === 'soft' && isLit(a.b, '') ? { ...a, extra: true } : a], t: TEXT };
    if (fn.name === 'isNaN' && a.t?.loose) c.ask(a.t.loose);
    if (fn.name === 'Number') return c.numberFrom(n, a, { k: 'call', fn, args, t: ANY });
    if (fn.name === 'Boolean') return kindOf(a) === 'yesno' ? a : { k: 'call', fn, args: [test(a)], t: YESNO };
  }
  return { k: 'call', fn, args, t: ANY };
}
/** list[list.length - 1] */
export const isLastOf = (list, key) => isList(list) && key.k === 'bin' && key.op === '-' && isLit(key.b, 1) && isCall(key.a, 'count') && sameTree(key.a.args[0], list);
