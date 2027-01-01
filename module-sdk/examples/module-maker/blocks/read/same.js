// Whether two pieces of code do the same, by their trees (tree.js). It goes one way: what the writers of blocks wrote may be more careful than what was there, as in
// number(a), a ?? '', list || [] and if (found) …, but never less. Names that a file makes for itself may be others, all the rest has to be equal. The blocks made from code are
// written again and have to stand this, so nothing that isn't the same can get through.
import { BESIDE, each, innerOf, isCall, isId, isPure, isSure, lit, methodOf, sameTree, some, uses } from './nodes.js';
import { TIME } from './madeUp.js';

/**
 * What is known while two are compared. names, back: which name stands for which, both ways; holes: with this, signs in the first one stand for anything ($_VALUE) or for a text
 * ($DATA), and what they stood for is kept here; trail: where it isn't the same, from the innermost place outwards: [{ at, line: whether it is a whole statement }]; ends: whether nothing comes
 * after the lines that are compared; goesOn(name): whether a function of the person's own may take its time.
 */
export const fresh = (holes, goesOn = () => false) => ({ names: new Map(), back: new Map(), trail: [], ends: !!holes, goesOn, ...(holes && { holes: new Map() }) });

/** Whether the code under two heads does the same. goesOn: see above. */
export function sameTop(w, o, goesOn) {
  const env = fresh(false, goesOn);
  if (w.k !== o.k || w.name !== o.name || w.head?.type !== o.head?.type || JSON.stringify(w.head?.fields) !== JSON.stringify(o.head?.fields)) return { same: false, trail: [] };
  w.params.forEach((p, i) => o.params[i] && !p.gone && bind(p.one, o.params[i].one, env));
  env.ends = w.k === 'when' && !w.leads;
  return { same: lines(w.body, o.body, env), trail: env.trail };
}
/** Compares something after which more comes, or nothing. */
function asEnd(env, ends, fn) {
  const was = env.ends;
  env.ends = ends;
  const is = fn();
  env.ends = was;
  return is;
}

function bind(a, b, env) {
  if (!a || !b) return false;
  env.names.set(a, b);
  env.back.set(b, a);
  return true;
}
/** Try one thing: where it was goes only with what didn't work. */
function tried(env, fn) {
  const many = env.trail.length;
  const was = env.holes && new Map(env.holes);
  if (fn()) {
    env.trail.length = many;
    return true;
  }
  if (was) env.holes = was;
  return false;
}
/** Try something else, of which nobody wants to hear when it doesn't work either. */
function orElse(env, fn) {
  const was = [...env.trail];
  if (tried(env, fn)) return true;
  env.trail = was;
  return false;
}

// ---- Values
export function value(w, o, env) {
  if (!w || !o) return !w && !o;
  if (env.holes && w.k === 'id' && w.name.startsWith('$_')) {
    if (env.holes.has(w.name)) return sameTree(env.holes.get(w.name), o);
    if (w.only && !w.only(o)) return false;
    if (some(o, (x) => x.k === 'id' && env.back.has(x.one))) return false;
    env.holes.set(w.name, o);
    return true;
  }
  const many = env.trail.length;
  if (tried(env, () => w.k === o.k && deep(w, o, env)) || orElse(env, () => careful(w, o, env))) {
    env.trail.length = many;
    return true;
  }
  if (o.at) env.trail.push({ at: o.at });
  return false;
}
/** What the writers add where something might be missing, or be a text. */
function careful(w, o, env) {
  // (Seconds that are written out as milliseconds.)
  if (env.holes && w.k === 'bin' && w.op === '*' && typeof w.b.v === 'number' && typeof o.v === 'number') return value(w.a, lit(o.v / w.b.v), env);
  if (isCall(w, 'number') && w.extra) return value(w.args[0], o, env);
  // (A function that the writers don't wait for has nothing to wait for.)
  if (w.fn?.own && o.k === 'await') return value(w, o.a, env);
  if ((w.k === 'soft' || w.k === 'or') && w.extra) return value(w.a, o, env);
  if (w.k === 'text' && w.extra) return value(w.parts[0], o, env);
  if (isCall(w, 'textOf') && isCall(o, 'dateText') && o.args.length === 1) return value(w.args[0], o.args[0], env);
  return w.k === 'and' && isCall(w.b, 'dateText') && sameTree(w.a, w.b.args[0]) && value(w.b, o, env);
}
const all = (w, o, env) => w.length === o.length && w.every((one, i) => value(one, o[i], env));
function deep(w, o, env) {
  switch (w.k) {
    case 'lit':
      return text(w.v, o.v, env);
    case 'id': {
      if (!w.one || !o.one) return !w.one && !o.one && w.name === o.name && !!w.kit === !!o.kit && !!w.own === !!o.own;
      // (What gets its value later was made at a place that nobody compares.)
      const isNew = (w.first && o.first) || (w.one.late && o.one.late);
      if (isNew && !env.names.has(w.one) && !env.back.has(o.one)) return bind(w.one, o.one, env);
      return env.names.get(w.one) === o.one && env.back.get(o.one) === w.one;
    }
    case 'words':
      return all(w.bits, o.bits, env);
    case 'obj': {
      const there = new Map(o.entries);
      const [[sign, is] = []] = w.entries;
      if (env.holes && w.entries.length === 1 && o.entries.length === 1 && /^\$[A-Z]+$/.test(sign)) return picked(sign, o.entries[0][0], env) && value(is, o.entries[0][1], env);
      return w.entries.length === there.size && w.entries.every(([key, v]) => there.has(key) && value(v, there.get(key), env));
    }
    case 'get':
      return !less(w, o, o.from, env) && value(w.from, o.from, env) && value(w.key, o.key, env);
    case 'call': {
      if (w.way === 'native' && o.way !== 'native') return false;
      // (What is copied is made a text first.)
      if (isCall(w, 'copyText') && isCall(o, 'copyText') && isCall(w.args[0], 'textOf') && !isCall(o.args[0], 'textOf')) return value(w.args[0].args[0], o.args[0], env);
      return !less(w, o, o.fn, env) && value(w.fn, o.fn, env) && all(w.args, o.args, env);
    }
    case 'bin':
      if (o.safe && !w.safe && !(o.b.k === 'lit' && o.b.v)) return false;
      return w.op === o.op && value(w.a, o.a, env) && value(w.b, o.b, env);
    case 'fn': {
      const given = Math.max(w.params.length, o.params.length);
      for (let i = 0; i < given; i++) {
        const [a, b] = [w.params[i], o.params[i]];
        if (a && b ? !value(a, b, env) : uses([(a ? w : o).v, ...((a ? w : o).body || [])], (a || b).one)) return false;
      }
      if (!w.v !== !o.v) {
        const body = (fn) => (fn.v ? [{ k: 'do', e: fn.v, at: fn.v.at }] : fn.body);
        return w.body && asEnd(env, true, () => lines(body(w), body(o), env));
      }
      return w.v ? value(w.v, o.v, env) : asEnd(env, true, () => lines(w.body, o.body, env));
    }
    case 'js':
      return w.type === o.type && JSON.stringify(w.bits) === JSON.stringify(o.bits) && all(w.of, o.of, env) && (!w.body || lines(w.body, o.body, env));
    default:
      return Object.keys({ ...w, ...o }).every((key) => {
        if (key === 'k' || BESIDE.has(key)) return true;
        const [a, b] = [w[key], o[key]];
        return Array.isArray(a) ? Array.isArray(b) && all(a, b, env) : a && typeof a === 'object' ? value(a, b, env) : a === b;
      });
  }
}
/** a?.b stops where there is no a: what is written has to do that, too, unless it is surely there. */
const less = (w, o, from, env) => !env.holes && !!o.opt && !w.opt && !isSure(from);
/** What is written out, and in patterns the signs for what is picked. */
function text(w, o, env) {
  if (w === o) return true;
  if (!env.holes || typeof w !== 'string' || typeof o !== 'string') return false;
  if (w.includes(TIME)) {
    const [before, after] = w.split(TIME);
    const time = o.slice(before.length, o.length - after.length);
    return o.startsWith(before) && o.endsWith(after) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) && picked('$TIME', time, env);
  }
  return /^\$[A-Z]+\d?$/.test(w) && picked(w, o, env);
}
function picked(sign, is, env) {
  if (env.holes.has(sign)) return env.holes.get(sign) === is;
  env.holes.set(sign, is);
  return true;
}

// ---- Statements
export function lines(w, o, env) {
  const now = [...w];
  for (let i = 0; i < o.length; i++) {
    if (!now[i] || !asEnd(env, env.ends && i === o.length - 1, () => line(now, i, o[i], env))) {
      env.trail.push({ at: o[i].at, line: true, many: o[i].many });
      return false;
    }
  }
  if (now.length === o.length) return true;
  if (o.length) env.trail.push({ at: o.at(-1).at, line: true });
  return false;
}
/** One statement: now is what is still to be compared, of which several may belong to this one. */
function line(now, i, o, env) {
  if (tried(env, () => one(now[i], o, env))) return true;
  // const found = …; if (found) found.done = true;    is    ….done = true;
  const [first, next] = [now[i], now[i + 1]];
  if (first.k === 'let' && first.v && next && uses(next, first.one) && canWait(next, first.one, first.v)) {
    const together = [...now.slice(0, i), swap(next, first.one, first.v), ...now.slice(i + 2)];
    if (orElse(env, () => line(together, i, o, env))) {
      now.splice(0, now.length, ...together);
      return true;
    }
  }
  return isGuard(first) && orElse(env, () => one(first.parts[0].body[0], o, env));
}
/** if (book) book.done = true: only that it is there is asked for what is done with it. */
function isGuard(line) {
  if (line.k !== 'if' || line.parts.length > 1 || line.last.length || line.parts[0].body.length !== 1) return false;
  const [{ test, body: [inner] }] = line.parts;
  let found = false;
  each(inner, (x) => void (x.k === 'get' && sameTree(x.from, test) && (found = true)));
  return found;
}
/** Whether a value that was kept in the line before can as well be worked out where it is used. */
function canWait(line, one, v) {
  const calm = isPure(v);
  let fine = true;
  let count = 0;
  (function look(e, inside) {
    if (isId(e, one)) {
      count++;
      if (inside) fine = false;
      return;
    }
    if (!uses(e, one)) {
      // (What is done before it is asked for might change it.)
      if (!isPure(e) && e.k !== 'id') fine = false;
      return;
    }
    if (e.k === 'fn' && !(calm && e.v && isPure(e.v))) inside = true;
    for (const part of innerOf(e)) look(part, inside);
  })(headOf(line, one), false);
  return fine && count > 0 && (calm || count === 1);
}
/** What of a statement runs at once and only one time. */
function headOf(line, one) {
  if (line.k === 'if') return uses(line.parts.slice(1), one) || uses(line.last, one) || (uses(line.parts[0].body, one) && !isGuard(line)) ? { k: 'fn', body: [line] } : isGuard(line) ? line : line.parts[0].test;
  if (['times', 'count', 'each', 'while', 'try'].includes(line.k)) return line.k === 'while' || uses(line.body, one) ? { k: 'fn', body: [line] } : { ...line, body: [] };
  return line;
}
function swap(e, one, v) {
  if (Array.isArray(e)) return e.map((x) => swap(x, one, v));
  if (!e || typeof e !== 'object') return e;
  if (isId(e, one)) return v;
  return Object.fromEntries(Object.entries(e).map(([key, x]) => [key, key === 'one' || BESIDE.has(key) ? x : swap(x, one, v)]));
}

const KNOWN = new Set(['toast', 'go', 'back', 'reset', 'copyText']);
/** Whether there is nothing to wait for. */
const isAtOnce = (e) => e.k === 'call' && ((e.fn.kit && KNOWN.has(e.fn.name)) || isCall(e.fn.from, 'part'));
/** Whether this is only begun where nobody waits for it: what comes after it goes on, and so does a button, which takes no second press until all is done. (A note is saved in a moment.) */
const isBegun = (e, env) => (e.fn?.own ? !env.ends || env.goesOn(e.fn.name) : !env.ends && isCall(e, 'tell', 'confirm', 'ask', 'choose'));
/** Lines after which something may still come: the next round, or what is done when they fail. */
const inner = (w, o, env) => asEnd(env, false, () => lines(w, o, env));
function one(w, o, env) {
  if (w.k !== o.k) return false;
  switch (w.k) {
    case 'do': {
      const [a, b] = [w.e, o.e].map((e) => (e.k === 'await' ? e.a : e));
      if (!value(a, b, env)) return false;
      // (To wait for nothing is nothing.)
      if (w.e.k !== 'await') return o.e.k !== 'await' || b.fn?.own || isAtOnce(b);
      return o.e.k === 'await' || o.handed || !isBegun(b, env);
    }
    case 'let':
      return value(w.v, o.v, env) && bind(w.one, o.one, env);
    case 'set':
      return w.op === o.op && value(w.to, o.to, env) && value(w.v, o.v, env);
    case 'if':
      return w.parts.length === o.parts.length && w.parts.every((p, i) => value(p.test, o.parts[i].test, env) && lines(p.body, o.parts[i].body, env)) && lines(w.last, o.last, env);
    case 'each':
      if ((o.copy && !w.copy) || (w.copy === 'needed' && !o.copy)) return false;
      return value(w.list, o.list, env) && bind(w.one, o.one, env) && inner(w.body, o.body, env);
    case 'times':
      return value(w.n, o.n, env) && inner(w.body, o.body, env);
    case 'count':
      return !w.down === !o.down && value(w.from, o.from, env) && value(w.to, o.to, env) && bind(w.one, o.one, env) && inner(w.body, o.body, env);
    case 'while':
      return value(w.test, o.test, env) && inner(w.body, o.body, env);
    case 'try':
      // (Where nothing was done about what went wrong, it is at least written down.)
      if (!o.other.length && w.other.length === 1 && w.other[0].k === 'do' && methodOf(w.other[0].e) === 'error') return inner(w.body, o.body, env);
      return inner(w.body, o.body, env) && (!w.one || !o.one ? !uses(w.other, w.one) && !uses(o.other, o.one) : bind(w.one, o.one, env)) && lines(w.other, o.other, env);
    case 'leave':
      return w.how === o.how;
    case 'return':
      return value(w.v, o.v, env);
    case 'cut':
      return value(w.list, o.list, env) && value(w.n, o.n, env);
    case 'js':
      return deep(w, o, env);
    default:
      return false;
  }
}
