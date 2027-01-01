// The small sums that stand in texts ("{glasses} of {goal}"), in "show only when" and in a progress bar. They are worked out here and never run as
// JavaScript (a module can't do that anyway), so nothing can be reached from them but the values they are given.
//   numbers, 'texts', true, false, nothing    names and paths: goal, item.title, week[0]
//   + - * / %    = != < <= > >= contains    and or not    yes ? this : that    round(x, 1) and the other functions.js ones
import { FUNCTIONS } from './functions.js';

const TOKEN = /\s*(?:(\d+(?:\.\d+)?)|'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|([\p{L}_$][\p{L}\p{N}_$]*)|(===?|!==?|<=|>=|&&|\|\||[-+*/%<>=!?:().,[\]]))/uy;
const WORDS = { true: true, false: false, nothing: null, null: null };
const BINARY = [['or', '||'], ['and', '&&'], ['=', '==', '===', '!=', '!==', '<', '<=', '>', '>=', 'contains'], ['+', '-'], ['*', '/', '%']];

/** The pieces of a text, [{ kind, text, at }], or null where it can't be read. */
export function tokens(source) {
  const all = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < source.length) {
    if (!source.slice(TOKEN.lastIndex).trim()) break;
    const m = TOKEN.exec(source);
    if (!m) return null;
    const [whole, number, single, double, name, sign] = m;
    const kind = number != null ? 'number' : single != null || double != null ? 'text' : name != null ? 'name' : 'sign';
    const text = number ?? single ?? double ?? name ?? sign;
    all.push({ kind, text: kind === 'text' ? text.replace(/\\(.)/g, '$1') : text, at: m.index + whole.length - whole.trimStart().length, end: TOKEN.lastIndex });
  }
  return all;
}

const isNothing = (v) => v == null || v === '';
const same = (a, b) => a === b || (isNothing(a) && isNothing(b)) || (a != null && b != null && typeof a !== 'object' && typeof b !== 'object' && String(a) === String(b));
const both = (a, b) => (Number.isFinite(+(a ?? 0)) && Number.isFinite(+(b ?? 0)) ? [+(a ?? 0), +(b ?? 0)] : [String(a ?? ''), String(b ?? '')]);
const number = (v) => (Number.isFinite(+v) ? +v : 0);
const DO = {
  '+': (a, b) => (typeof a === 'string' || typeof b === 'string' ? String(a ?? '') + String(b ?? '') : number(a) + number(b)),
  '-': (a, b) => number(a) - number(b),
  '*': (a, b) => number(a) * number(b),
  '/': (a, b) => (number(b) ? number(a) / number(b) : 0),
  '%': (a, b) => (number(b) ? number(a) % number(b) : 0),
  '=': same,
  '!=': (a, b) => !same(a, b),
  '<': (a, b) => (([x, y]) => x < y)(both(a, b)),
  '<=': (a, b) => (([x, y]) => x <= y)(both(a, b)),
  '>': (a, b) => (([x, y]) => x > y)(both(a, b)),
  '>=': (a, b) => (([x, y]) => x >= y)(both(a, b)),
  contains: (a, b) => FUNCTIONS.contains(a, b),
};
const SAME = { '==': '=', '===': '=', '!==': '!=' };

/** A field of a value, only ever one of its own. */
function fieldOf(value, key) {
  if (value == null) return undefined;
  if (key === 'length' && (typeof value === 'string' || Array.isArray(value))) return value.length;
  if (typeof value === 'string') return Number.isInteger(key) ? [...value][key] : undefined;
  return typeof value === 'object' && Object.hasOwn(value, key) ? value[key] : undefined;
}

/** What is yes: everything but nothing, 0, an empty text and an empty list. */
export const isYes = (v) => (Array.isArray(v) ? v.length > 0 : !!v);

function parse(source) {
  const all = tokens(source);
  if (!all?.length) throw new Error(all ? 'There is nothing here' : 'A sign here is not known');
  let at = 0;
  const peek = (...texts) => at < all.length && all[at].kind !== 'text' && texts.includes(all[at].text);
  const take = (...texts) => peek(...texts) && all[at++].text;
  const need = (text) => {
    if (!take(text)) throw new Error(`"${text}" is missing${all[at] ? ` before "${all[at].text}"` : ' at the end'}`);
  };

  function choice() {
    const test = level(0);
    if (!take('?')) return test;
    const yes = choice();
    need(':');
    const no = choice();
    return (get) => (isYes(test(get)) ? yes(get) : no(get));
  }
  function level(n) {
    if (n === 2 && take('not', '!')) {
      const what = level(2);
      return (get) => !isYes(what(get));
    }
    if (n === BINARY.length) return unary();
    let left = level(n + 1);
    for (let sign; (sign = take(...BINARY[n])); ) {
      const [a, b] = [left, level(n + 1)];
      if (n < 2) {
        // (each side is worked out once: with twice, ten of them one after the other would be a thousand)
        left = (get) => {
          const first = a(get);
          return isYes(first) === (n === 0) ? first : b(get);
        };
      } else {
        const run = DO[SAME[sign] || sign];
        left = (get) => run(a(get), b(get));
      }
    }
    return left;
  }
  function unary() {
    if (take('-')) {
      const what = unary();
      return (get) => -number(what(get));
    }
    let value = single();
    for (;;) {
      const from = value;
      if (take('.')) {
        const key = all[at++];
        if (key?.kind !== 'name') throw new Error('A name is missing after "."');
        value = (get) => fieldOf(from(get), key.text);
      } else if (take('[')) {
        const key = choice();
        need(']');
        value = (get) => fieldOf(from(get), key(get));
      } else return value;
    }
  }
  function single() {
    const token = all[at++];
    if (!token) throw new Error('It ends too early');
    if (token.kind === 'number') return () => +token.text;
    if (token.kind === 'text') return () => token.text;
    if (token.text === '(') {
      const inside = choice();
      need(')');
      return inside;
    }
    if (token.kind !== 'name') throw new Error(`"${token.text}" can't stand here`);
    const { text: name } = token;
    if (take('(')) {
      if (!Object.hasOwn(FUNCTIONS, name)) throw new Error(`There is no ${name}()`);
      const given = [];
      while (!take(')')) {
        if (given.length) need(',');
        given.push(choice());
      }
      return (get) => FUNCTIONS[name](...given.map((g) => g(get)));
    }
    if (Object.hasOwn(WORDS, name)) return () => WORDS[name];
    return (get) => get(name);
  }

  const run = choice();
  if (at < all.length) throw new Error(`"${all[at].text}" can't stand here`);
  return run;
}

const known = new Map();
/** { run(get), error }: run works it out, with get(name) for the names in it; error says why it can't be read, or ''. */
export function compile(source) {
  const key = String(source ?? '');
  if (!known.has(key)) {
    try {
      const run = parse(key);
      // (What can't be worked out, as with a unit that doesn't exist, comes to nothing: the rest of the screen has to go on.)
      const safe = (get) => {
        try {
          return run(get);
        } catch {
          return undefined;
        }
      };
      known.set(key, { run: safe, error: '' });
    } catch (e) {
      known.set(key, { run: () => undefined, error: e.message });
    }
  }
  return known.get(key);
}
/** Work it out: work('glasses / goal', (name) => data[name]). Nothing when it can't be read. */
export const work = (source, get) => compile(source).run(get);

// "{…}" in a text; "{{" and "}}" are the brackets themselves.
const HOLE = /\{\{|\}\}|\{([^{}]*)\}/g;
/** A text with what stands in {…} worked out, and written with show(value). What can't be read stays as it is. */
export const fillIn = (text, get, show = String) =>
  text.replace(HOLE, (all, source) => {
    if (source == null) return all[0];
    const { run, error } = compile(source);
    return error ? all : show(run(get));
  });
/** What stands in the {…} of a text, as written. */
export const holes = (text) => [...String(text ?? '').matchAll(HOLE)].map((m) => m[1]).filter((m) => m != null);

/** The names that a sum asks for: namesIn('item.price * count(week)') is ['item', 'week']. Not what comes after a dot, nor functions. */
export function namesIn(source) {
  const all = tokens(String(source ?? '')) || [];
  const names = all.filter((token, i) => token.kind === 'name' && !isPart(all, i) && !Object.hasOwn(WORDS, token.text) && !SIGNS.has(token.text));
  return [...new Set(names.map((n) => n.text))];
}
const SIGNS = new Set(['and', 'or', 'not', 'contains']);
const isPart = (all, i) => (all[i - 1]?.kind === 'sign' && all[i - 1].text === '.') || (all[i + 1]?.kind === 'sign' && all[i + 1].text === '(');
/** The same sum with other names in it: fn(name) is what stands there then, or nothing where it stays. */
export function withNames(source, fn) {
  const text = String(source ?? '');
  const all = tokens(text) || [];
  return all
    .filter((token, i) => token.kind === 'name' && !isPart(all, i) && !Object.hasOwn(WORDS, token.text) && !SIGNS.has(token.text))
    .reduceRight((now, { text: name, at, end }) => `${now.slice(0, at)}${fn(name) ?? name}${now.slice(end)}`, text);
}
/** The same sum with a name changed in it. */
export const renameIn = (source, from, to) => withNames(source, (name) => (name === from ? to : undefined));
/** The same for a text with sums in {…}: change(what stands there). */
export const inHoles = (text, change) => String(text ?? '').replace(HOLE, (all, source) => (source == null ? all : `{${change(source)}}`));
export const renameInText = (text, from, to) => inHoles(text, (source) => renameIn(source, from, to));
