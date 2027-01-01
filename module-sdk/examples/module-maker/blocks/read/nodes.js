// The pieces that tree.js puts together, and what can be asked of them. What is written here is the same for every value of its kind; what hangs on the kind asks for it.
import { ANY, NUMBER, TEXT, YESNO } from '../types.js';
import { typeOfCall } from '../write/sum.js';

const NOTHING = { kind: 'nothing' };
export const lit = (v) => ({ k: 'lit', v, t: typeof v === 'number' ? NUMBER : typeof v === 'string' ? TEXT : typeof v === 'boolean' ? YESNO : NOTHING });
/** Something of the kit, and a call of it. */
export const ofKit = (name) => ({ k: 'id', name, kit: true, t: ANY });
export const call = (name, args, t = typeOfCall(name, args[0]?.t)) => ({ k: 'call', fn: ofKit(name), args, t });
export const get = (from, key, t = ANY, more) => ({ k: 'get', from, key, t, ...more });

export const isCall = (e, ...names) => e?.k === 'call' && e.fn.k === 'id' && !!e.fn.kit && names.includes(e.fn.name);
/** The name of a method that is called, or undefined: list.push(a) */
export const methodOf = (e) => (e?.k === 'call' && e.fn.k === 'get' && e.fn.key.k === 'lit' ? e.fn.key.v : undefined);
export const isLit = (e, v) => e?.k === 'lit' && e.v === v;
export const isId = (e, one) => e?.k === 'id' && !!e.one && e.one === one;
export const isData = (e) => e?.k === 'get' && e.from.k === 'id' && e.from.kit && e.from.name === 'data' && e.key.k === 'lit' && typeof e.key.v === 'string';
export const kindOf = (e) => e?.t?.kind || 'any';
export const isList = (e) => kindOf(e) === 'list';
export const isText = (e) => kindOf(e) === 'text' || kindOf(e) === 'day';
/** Whether it is surely what its kind says, and not missing. */
export const isSure = (e) => !['any', 'nothing'].includes(kindOf(e)) && !e.t.maybe;
/** What is one value, and no list or thing: two of these are the same when they are written the same. */
export const isPlain = (t) => ['number', 'text', 'yesno', 'day'].includes(t?.kind);

/** What is kept with a piece and doesn't change what it means. */
export const BESIDE = new Set(['t', 'at', 'extra', 'way', 'many', 'say', 'first', 'text', 'given', 'handed']);
/** Every piece that is right in this one. */
export function innerOf(e) {
  const all = [];
  for (const key in e) {
    if (key === 'one' || BESIDE.has(key)) continue;
    const look = (v) => {
      if (Array.isArray(v)) v.forEach(look);
      else if (v?.k) all.push(v);
      else if (v && typeof v === 'object') Object.values(v).forEach(look);
    };
    look(e[key]);
  }
  return all;
}
/** This piece and all in it: fn(piece); what gives false isn't looked into. A list of pieces may be given, too. */
export function each(e, fn) {
  for (const one of Array.isArray(e) ? e : [e]) if (one && fn(one) !== false) each(innerOf(one), fn);
}
export function some(e, is) {
  let found = false;
  each(e, (one) => !(found ||= is(one)));
  return found;
}
/** How often something that was made here is used in it. */
export function uses(e, one) {
  let count = 0;
  each(e, (x) => void (x.k === 'id' && x.one === one && count++));
  return count;
}
/** Whether two pieces of one file are the same. */
export function sameTree(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)].filter((key) => !BESIDE.has(key)));
  return [...keys].every((key) => (key === 'one' ? a.one === b.one : (a[key] ?? null) === (b[key] ?? null) || sameTree(a[key], b[key])));
}
/** A name or a field of one, as a text that says which: data.books, or null. */
export function path(e) {
  if (e?.k === 'id') return e.one ? `#${e.one.number}` : e.name;
  if (e?.k !== 'get' || e.key.k !== 'lit') return null;
  const from = path(e.from);
  return from && `${from}.${e.key.v}`;
}

/** Functions that only look at what they are given. */
const LOOKS = new Set('map filter find findIndex findLast some every reduce includes indexOf lastIndexOf slice at join trim toUpperCase toLowerCase startsWith endsWith replaceAll replace split concat toString toFixed padStart padEnd repeat charAt keys values entries flat flatMap'.split(' '));
const DOES = new Set('random pick shuffle notes labels ui block toast confirm ask choose tell go back reset copyText undo when part permissions'.split(' '));
/** Whether nothing happens when it is worked out, and it can be done at any time before what it is made of changes. */
export const isPure = (e) => !some(e, (x) => x.k === 'await' || x.k === 'new' || x.k === 'js' || (x.k === 'call' && !(x.fn.kit ? !DOES.has(x.fn.name) : LOOKS.has(methodOf(x)) || (methodOf(x) && x.fn.from.name === 'Math' && !x.fn.from.one && methodOf(x) !== 'random') || (x.fn.name === 'String' && !x.fn.one))) || (x.k === 'fn' && !x.v));

// ---- Yes or no
const OPPOSITE = { '===': '!==', '!==': '===', '<': '>=', '>=': '<', '>': '<=', '<=': '>' };
/** The opposite of something that is asked for being so or not. */
export function not(e) {
  if (e.k === 'not') return e.a;
  // (Of what may be missing, neither < nor >= is so.)
  const isClear = e.k === 'bin' && OPPOSITE[e.op] && (e.op.endsWith('==') || (isSure(e.a) && isSure(e.b)));
  if (isClear) return { ...e, op: OPPOSITE[e.op] };
  if (e.k === 'lit' && typeof e.v === 'boolean') return lit(!e.v);
  return { k: 'not', a: e, t: YESNO };
}
/** There is no value: == null */
export function none(e) {
  if (e.t?.full) return call('empty', [e]);
  return ['thing', 'note'].includes(kindOf(e)) ? not(e) : { k: 'none', a: e, t: YESNO };
}
/** empty(e), where it can't be a text or a list: whether it is there. */
export const empty = (e) => (!e.t?.full && ['number', 'yesno', 'thing', 'note'].includes(kindOf(e)) ? none(e) : call('empty', [e]));
/** A value as it counts in an if: a text is yes when there is something in it, and so is how many there are in a list. */
export function test(e) {
  if (e.k === 'not') return not(test(e.a));
  if (e.k === 'and' || e.k === 'or') return { ...e, a: test(e.a), b: test(e.b), t: YESNO };
  if (isCall(e, 'count') || isCall(e, 'length')) return not(call('empty', [e.args[0]]));
  if (e.k !== 'lit' && (isText(e) || e.t?.full)) return not(call('empty', [e]));
  return e;
}

// ---- Numbers and texts
/** e + n, worked out where it can be: (i + 1) - 1 is i. */
export function plus(e, n) {
  if (!n) return e;
  if (e.k === 'lit' && typeof e.v === 'number') return lit(e.v + n);
  const of = (a, by) => ({ k: 'bin', op: by < 0 ? '-' : '+', a, b: lit(Math.abs(by)), t: numberOf(e) });
  if (e.k === 'bin' && (e.op === '+' || e.op === '-') && e.b.k === 'lit' && typeof e.b.v === 'number') {
    const by = (e.op === '+' ? e.b.v : -e.b.v) + n;
    return by ? of(e.a, by) : e.a;
  }
  return of(e, n);
}
export const minus = (e) => (e.k === 'lit' && typeof e.v === 'number' ? lit(-e.v) : e.k === 'neg' ? e.a : { k: 'neg', a: e, t: NUMBER });
/** Several values as one text. */
export function cat(...given) {
  const parts = [];
  for (const one of given.flatMap((e) => (e.k === 'text' ? e.parts : [e]))) {
    const last = parts.at(-1);
    const isWritten = one.k === 'lit' && typeof one.v === 'string';
    if (isWritten && last?.k === 'lit' && typeof last.v === 'string') parts[parts.length - 1] = lit(last.v + one.v);
    else if (!isLit(one, '')) parts.push(one.k === 'soft' && isLit(one.b, '') ? (isSure(one.a) ? one.a : { ...one, extra: true }) : one);
  }
  if (!parts.length) return lit('');
  return parts.length === 1 && isText(parts[0]) && isSure(parts[0]) ? parts[0] : { k: 'text', parts, t: TEXT };
}
/** The type of a number that is made of these. loose: where a text is made a number in it, which may come to none (means.js). */
export function numberOf(...from) {
  const loose = from.map((e) => e.t?.loose).find((at) => at != null);
  return loose == null ? NUMBER : { ...NUMBER, loose };
}
/** A number out of what may be a text; extra: where only a number is wanted, so that it is as well without this. */
export const number = (e, extra) => (kindOf(e) === 'number' && isSure(e) ? e : { ...call('number', [e]), ...(extra && { extra }) });
/** Where a number is wanted. */
export const asNumber = (e) => (isCall(e, 'number') && e.args.length === 1 ? { ...e, extra: true } : e);
