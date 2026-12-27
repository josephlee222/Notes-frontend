// Formulas, for the tables and the calculations: "Price * Qty", "sum(Price) / count(Price)", "B2 + C2", "if(Stock < 5, "low", "")".
// read() makes a tree of one and work() works it out, asking `at` (sheet.js, sums.js) for what names and cells say.
// Nothing is ever run as code.
import { add, grown, halfWidth, joinedAt, leastOf, money, number, numberAt, over, readNumber, round, tidy, times, today } from './numbers.js';
import { alike, clashOf, CODES, largeAt, NONE, PERCENT, shared, SIGNS, sizes, unitOf } from './units.js';

/** What is wrong with a formula. code: syntax, name, function, gone, self, zero, number, arguments, deep, above, units; about: the words it is about. */
export class FormulaError extends Error {
  constructor(code, about = '') {
    super(code);
    this.code = code;
    this.about = about;
  }
}
const fail = (code, about) => {
  throw new FormulaError(code, about);
};

// ---- Words -----------------------------------------------------------------------------------------------------------

const LETTER = /[\p{L}\p{M}_]/u;
const WORDY = /[\p{L}\p{M}\p{N}_]/u;
const plainName = /^[\p{L}_][\p{L}\p{M}\p{N}_]*(?: [\p{L}\p{M}\p{N}_]+)*$/u;
const WORDS = new Set(['of', 'x', 'and', 'or', 'not', 'true', 'false']);
// (İ is two letters in small ones, and then places in the text wouldn't be the same any more.)
const small = (text) => text.replace(/İ/g, 'i').toLowerCase();
/** Names are the same whatever their case, spaces and width. */
export const nameKey = (name) => small(halfWidth(name).trim().replace(/\s+/g, ' '));
/** A name the way it goes in a formula: [2024] and [Price/kg] need the brackets. */
export const quoted = (name) => (plainName.test(halfWidth(name)) && !WORDS.has(nameKey(name)) ? name : `[${name}]`);

/** 0 -> A, 26 -> AA */
export const letterOf = (col) => (col < 26 ? '' : String.fromCharCode(64 + Math.floor(col / 26))) + String.fromCharCode(65 + (col % 26));
export const colOf = (letters) => [...letters.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
export const cellName = (row, col) => `${letterOf(col)}${row}`;

const CELL = /^\$?([a-z]{1,2})\$?([1-9]\d{0,4})(?![\p{L}\p{N}_(])/iu;
const COLUMNS = /^\$?([a-z]{1,2}):\$?([a-z]{1,2})(?![\p{L}\p{N}_(])/iu;
const DIGITS = /^(?:\d+(?:\.\d+)?|\.\d+)/;
const UNIT = /^\s?[\p{L}°µ\u2103\u2109\u3380-\u33df][\p{L}°µ²³/]{0,19}/u;
const MONEY = new RegExp(`^(?:[A-Z]{0,3}[${SIGNS}]|(?:${CODES})(?=\\s?\\d))\\s?(?=[\\d.])`);
// B$5. (Not A$4.50 or A$1,200.)
const PINNED = /^([A-Z]{1,2})\$([1-9]\d{0,4})(?!\.?\d|[\p{L}_(])/u;
const MONEY_AFTER = new RegExp(`^\\s?(?:[${SIGNS}円元](?!\\s?[\\d.])|(?:${CODES})(?![\\p{L}\\p{N}]))`, 'u');

/**
 * A formula in tokens: { type, start, end, ... }. names: the names it may use, as [{ key }] (see nameKey), with `i` for
 * where they are. cells: whether B2 is a cell. units: whether a word after a number is its unit ("2 kg").
 */
export function tokens(source, { names = [], cells = true, units = false } = {}) {
  const text = halfWidth(source);
  const low = small(text);
  const byLength = names.length > 1 ? [...names].sort((a, b) => b.key.length - a.key.length) : names;
  const found = (at) => {
    for (const name of byLength) {
      // (3 is a number, also where a column is called that; [3] is the column.)
      if (!name.key || name.key.length > 200 || /^[\d.,\s]+%?$/.test(name.key)) continue;
      // (Several spaces in the text are one in the name.)
      let k = 0;
      let i = at;
      while (k < name.key.length && low[i] === name.key[k]) {
        k++;
        i++;
        if (name.key[k - 1] === ' ') while (low[i] === ' ') i++;
      }
      if (k === name.key.length && !(WORDY.test(name.key.at(-1)) && WORDY.test(low[i] || ''))) return { name, end: i };
    }
    return null;
  };
  const out = [];
  const depth = []; // for each open parenthesis: whether it is a function's
  let i = 0;
  const push = (type, end, more) => {
    out.push({ type, start: i, end, ...more });
    i = end;
  };
  // Whether what comes next continues a value rather than starts one.
  const after = () => ['number', 'name', 'cell', 'cells', 'text', ')', '%'].includes(out.at(-1)?.type);
  /** The number that starts here: { words, value }, or null. (In the brackets of a function a comma sets values apart.) */
  const amount = (from) => {
    const part = text.slice(from, from + 40);
    const joined = depth.at(-1) && joinedAt(part.split(',')[0]);
    if (joined) return { words: joined.words, value: { n: joined.n, unit: NONE, places: 0, fixed: true } };
    const words = depth.at(-1) && DIGITS.exec(part)?.[0];
    const m = depth.at(-1) ? words && { words, n: Number(words), places: (words.split('.')[1] || '').length } : numberAt(part);
    return m ? { words: m.words, value: { n: m.n, unit: NONE, places: m.places, fixed: true } } : null;
  };
  while (i < text.length) {
    const c = text[i];
    if (c === ' ' || c === '\t') {
      i++;
      continue;
    }
    const rest = text.slice(i, i + 80);
    const gone = /^#REF!/i.exec(rest);
    if (gone) {
      push('gone', i + 5);
      continue;
    }
    if (c === '"') {
      const end = text.indexOf('"', i + 1);
      if (end < 0) fail('syntax', source.slice(i));
      push('text', end + 1, { value: source.slice(i + 1, end) });
      continue;
    }
    if (c === '[') {
      // (A name may have brackets itself: [Weight [kg]].)
      const own = byLength.find((n) => n.key.includes(']') && nameKey(text.slice(i + 1, i + 1 + n.key.length)) === n.key && text[i + 1 + n.key.length] === ']');
      const end = own ? i + 1 + own.key.length : text.indexOf(']', i);
      if (end < 0) fail('syntax', source.slice(i));
      const key = nameKey(text.slice(i + 1, end));
      const name = names.find((n) => n.key === key);
      push('name', end + 1, { name, words: source.slice(i + 1, end) });
      continue;
    }
    // (B$5 is a cell where the table has it, and else five Brunei dollars.)
    const pinned = typeof cells === 'function' && !after() && PINNED.exec(rest);
    if (pinned && (depth.at(-1) || !/^,\d{3}(?!\d)/.test(rest.slice(pinned[0].length))) && cells(Number(pinned[2]), colOf(pinned[1]))) {
      push('cell', i + pinned[0].length, { col: colOf(pinned[1]), row: Number(pinned[2]) });
      continue;
    }
    const named = !(after() && /^x[\s\d(]/i.test(rest)) && found(i);
    // (A:C are three columns, also when one of them is called A.)
    const range = cells && COLUMNS.exec(rest);
    if (range && !(named && named.end >= i + range[0].length)) {
      push('columns', i + range[0].length, { a: colOf(range[1]), b: colOf(range[2]) });
      continue;
    }
    if (named && !(isFunction(named.name.key) && /^\s*\(/.test(text.slice(named.end)))) {
      push('name', named.end, { name: named.name, words: source.slice(i, named.end) });
      continue;
    }
    const money = !after() && MONEY.exec(rest);
    if (money) {
      const at = i + money[0].length;
      const m = amount(at);
      if (m) {
        const end = at + m.words.length;
        const large = largeAt(text.slice(end, end + 3));
        push('number', end + (large?.length || 0), { value: grown({ ...m.value, unit: unitOf(money[0]) }, m.words, large) });
        continue;
      }
    }
    const digit = amount(i);
    if (digit) {
      const day = /^(?:19|20|21)\d\d([-/.])\d{1,2}\1\d{1,2}(?![\d/.])/.exec(rest);
      const written = day && readNumber(day[0]);
      if (written) {
        push('number', i + day[0].length, { value: written });
        continue;
      }
      let end = i + digit.words.length;
      const large = found(end) ? null : largeAt(text.slice(end, end + 3));
      end += large?.length || 0;
      const as = (unit) => push('number', end + unit.length, { value: grown({ ...digit.value, unit: unitOf('', unit) }, digit.words, large) });
      const sign = MONEY_AFTER.exec(text.slice(end, end + 8));
      const unit = !sign && units && UNIT.exec(text.slice(end, end + 30));
      if (sign) as(sign[0]);
      else if (unit && !/^\s?(?:x|of|and|or|st|nd|rd|th)$/i.test(unit[0]) && !found(end + unit[0].search(/\S/)) && text[end + unit[0].length] !== '(') as(unit[0]);
      else as('');
      continue;
    }
    if (after() && /^x(?=[\s\d(])/i.test(rest)) {
      push('*', i + 1); // 3x4
      continue;
    }
    const cell = cells && CELL.exec(rest);
    if (cell) {
      push('cell', i + cell[0].length, { col: colOf(cell[1]), row: Number(cell[2]) });
      continue;
    }
    if (LETTER.test(c)) {
      let end = i + 1;
      while (end < text.length && WORDY.test(text[end])) end++;
      const word = low.slice(i, end);
      if (word === 'of' && after()) push('*', end);
      else if (word === 'true' || word === 'false') push('text', end, { value: word === 'true' });
      else push('word', end, { word, words: source.slice(i, end) });
      continue;
    }
    const two = { '<=': '<=', '>=': '>=', '<>': '<>', '!=': '<>', '==': '=' }[text.slice(i, i + 2)];
    if (two) {
      push(two, i + 2);
      continue;
    }
    const one = { '≤': '<=', '≥': '>=', '≠': '<>', ';': ',', '·': '*' }[c] || c;
    if (!'+-*/^%()<>=,&:'.includes(one[0])) fail('syntax', source.slice(i, i + 1));
    if (one === '(') depth.push(out.at(-1)?.type === 'word');
    if (one === ')') depth.pop();
    push(one, i + 1);
  }
  return out;
}

// ---- The tree --------------------------------------------------------------------------------------------------------

const POWER = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 6 };
const SIGN = 5;

/** The tree of a formula, or a FormulaError. options: see tokens(). */
export function read(source, options) {
  if (source.length > 10_000) fail('deep');
  const list = tokens(source, options);
  let at = 0;
  let deep = 0;
  const next = () => list[at];
  const take = (type) => (next()?.type === type ? list[at++] : fail('syntax', next() ? source.slice(next().start, next().end) : ''));

  function value() {
    const token = list[at++];
    if (!token) fail('syntax');
    switch (token.type) {
      case 'number':
      case 'text':
        return { type: 'value', value: token.value };
      case 'gone':
        return { type: 'gone' };
      case 'name':
        return token.name ? { type: 'name', name: token.name, also: isFunction(token.name.key), alone: list.length === 1 } : { type: 'unknown', words: token.words };
      case 'columns':
        return { type: 'columns', a: Math.min(token.a, token.b), b: Math.max(token.a, token.b) };
      case 'cell': {
        if (next()?.type !== ':') return { type: 'cell', row: token.row, col: token.col };
        at++;
        const end = take('cell');
        return { type: 'cells', top: Math.min(token.row, end.row), bottom: Math.max(token.row, end.row), left: Math.min(token.col, end.col), right: Math.max(token.col, end.col) };
      }
      case '-':
      case '+': {
        const inner = part(SIGN);
        return token.type === '-' ? { type: 'minus', a: inner } : inner;
      }
      case '(': {
        const inner = part(0);
        take(')');
        return inner;
      }
      case 'word': {
        const known = isFunction(token.word);
        if (next()?.type !== '(') return known ? { type: 'call', name: known, args: [] } : { type: 'unknown', words: token.words };
        at++;
        const args = [];
        while (next()?.type !== ')') {
          if (args.length) take(',');
          args.push(part(0));
        }
        at++;
        if (!known) fail('function', token.words);
        return { type: 'call', name: known, args };
      }
      default:
        return fail('syntax', source.slice(token.start, token.end));
    }
  }
  function part(least) {
    // (A formula may come from anyone: a thousand open parentheses shouldn't fill up the stack.)
    if (++deep > 60) fail('deep');
    let a = value();
    for (;;) {
      const token = next();
      if (!token) break;
      if (token.type === '%') {
        at++;
        a = { type: 'percent', a };
        continue;
      }
      const power = POWER[token.type];
      if (!power || power <= least) break;
      at++;
      const b = part(token.type === '^' ? power - 1 : power);
      a = { type: 'both', op: token.type, a, b };
    }
    deep--;
    return a;
  }
  const tree = part(0);
  if (next()) fail('syntax', source.slice(next().start, next().end));
  return tree;
}

/** Every node of a tree. */
export function* nodes(tree) {
  const left = [tree];
  for (let node = left.pop(); node; node = left.pop()) {
    yield node;
    for (const child of [node.a, node.b, ...(node.args || [])]) if (child?.type) left.push(child);
  }
}

// ---- Working it out --------------------------------------------------------------------------------------------------

const isNumber = (v) => v != null && typeof v === 'object';
/** What a value says as text. */
const asText = (v, at) => (v == null ? '' : typeof v === 'string' ? v : at.write(v));
const ZERO = number(0, { places: 0, fixed: true });
const asNumber = (v) => (v == null ? ZERO : isNumber(v) ? v : typeof v === 'boolean' ? number(v ? 1 : 0, { places: 0 }) : readNumber(v) || fail('number', v));
const isTrue = (v) => (isNumber(v) ? v.n !== 0 : !!v);

function compare(a, b, at) {
  if (isNumber(a) || isNumber(b)) {
    const [x, y] = [a, b].map((v) => (v == null || v === '' ? number(0) : isNumber(v) ? v : typeof v === 'string' ? readNumber(v) : null));
    // (The dust of a division is no difference.)
    if (x && y) {
      const [m, n] = sizes(x, y);
      return Math.abs(m - n) <= 1e-12 * Math.max(Math.abs(m), Math.abs(n)) ? 0 : Math.sign(m - n);
    }
    return isNumber(a) ? -1 : 1; // (numbers before words)
  }
  const [x, y] = [a, b].map((v) => String(v ?? '').trim().toLowerCase());
  // What a cell shows is what people compare with: "Yes" in their language, "yes" and "true".
  if (typeof a !== typeof b && (typeof a === 'boolean' || typeof b === 'boolean')) {
    const [v, said] = typeof a === 'boolean' ? [a, y] : [b, x];
    if (said === at.write(v).toLowerCase() || said === (v ? 'yes' : 'no')) return 0;
  }
  return x < y ? -1 : x > y ? 1 : 0;
}
const COMPARE = { '=': (c) => c === 0, '<>': (c) => c !== 0, '<': (c) => c < 0, '>': (c) => c > 0, '<=': (c) => c <= 0, '>=': (c) => c >= 0 };

/**
 * What a tree comes to: a number (see numbers.js), a text, true or false, or null for nothing. at: { name(name), cell(row,
 * col) one value each; column(name), columns(a, b), cells(node), above(the function) many of them; write(value) }, which
 * throw FormulaErrors of their own. own(name, alone): whether this name can't be meant here, so it is the function with that
 * name. inRow: a row of a table, where sum(Jan, Feb) means the cells of that row.
 */
export function work(tree, at) {
  switch (tree.type) {
    case 'value':
      return tree.value;
    case 'gone':
      return fail('gone');
    case 'unknown':
      return fail('name', tree.words);
    case 'name':
      // Under a column called “Sum”, =sum is still its sum.
      return tree.also && at.own?.(tree.name, tree.alone) ? call(tree.also, [], at) : at.name(tree.name);
    case 'cell':
      return at.cell(tree.row, tree.col);
    case 'cells':
    case 'columns':
      return fail('above');
    case 'minus': {
      const a = work(tree.a, at);
      if (a == null) return null;
      const v = asNumber(a);
      return { ...v, n: -v.n };
    }
    case 'percent': {
      const v = asNumber(work(tree.a, at));
      return { ...v, n: tidy(v.n / 100), unit: PERCENT };
    }
    case 'both':
      return both(tree.op, work(tree.a, at), work(tree.b, at), at);
    default: {
      const make = () => call(tree.name, tree.args, at);
      return at.once ? at.once(tree, make) : make();
    }
  }
}
/** (Without arguments a function is about what is above it, and which cells those are depends on the function.) */
const call = (name, args, at) => FUNCTIONS[name](args, args.length ? at : { ...at, above: () => at.above(name) });
function both(op, a, b, at) {
  // (An empty cell is neither more nor less than anything.)
  if ((a == null || b == null) && /^[<>]=?$/.test(op)) return null;
  // (Nothing is less than 1, but a 0 that someone wrote is something.)
  if ((op === '=' || op === '<>') && ((isNumber(a) && b === '') || (a === '' && isNumber(b)))) return op === '<>';
  if (COMPARE[op]) return COMPARE[op](compare(a, b, at));
  if (op === '&') {
    const [x, y] = [asText(a, at), asText(b, at)];
    return x.length + y.length > 10_000 ? fail('deep') : x + y;
  }
  // A row that isn't filled in yet has no total yet.
  if (a == null && b == null) return null;
  if ((a == null || b == null) && op !== '+' && op !== '-') return null;
  const x = asNumber(a);
  const y = asNumber(b);
  let v;
  if (op === '+') v = add(x, y);
  else if (op === '-') v = add(x, y, -1);
  else if (op === '*') v = times(x, y);
  else if (op === '/') v = y.n === 0 ? fail('zero') : over(x, y);
  else v = number(x.n ** y.n, { unit: x.unit === PERCENT ? NONE : x.unit });
  if (Number.isNaN(v.n) && /[+-]/.test(op)) fail('units', clashOf([x, y]));
  return Number.isFinite(v.n) ? v : fail('number', String(v.n));
}

/** All the values some arguments stand for: cells and whole columns, each on its own. */
function many(args, at) {
  if (!args.length) return at.above();
  // Several names in a row of a table are that row's cells; one is the whole column.
  const own = at.inRow && args.length > 1;
  return args.flatMap((arg) => {
    if (arg.type === 'name' && !own) return at.column(arg.name);
    if (arg.type === 'cells') return at.cells(arg);
    if (arg.type === 'columns') return at.columns(arg.a, arg.b);
    return [work(arg, at)];
  });
}
const numbers = (args, at) => together(many(args, at).filter(isNumber));
const together = (list) => alike(list) || fail('units', clashOf(list));
const filled = (v) => v != null && v !== '';

const total = (list) => {
  // (Adding up the way a person would: without the dust of binary fractions piling up.)
  let sum = 0;
  let lost = 0;
  for (const { n } of list) {
    const y = n - lost;
    const next = sum + y;
    lost = next - sum - y;
    sum = next;
  }
  return sum;
};
const places = (list) => (list.some((v) => v.places == null) ? null : list.reduce((most, v) => Math.max(most, v.places), 0));
const like = (list, n, more) => number(n, { unit: shared(list), places: places(list), fixed: list.every((v) => v.fixed), least: leastOf(list), ...more });
const mean = (list) => (list.length ? money(like(list, total(list) / list.length, { places: null, fixed: false }), { places: places(list) }) : null);

/** Which values pass: ">5", "<>done", "milk" or a value. */
function passes(rule, at) {
  const m = typeof rule === 'string' && /^\s*(<=|>=|<>|!=|=|<|>)?\s*(.*?)\s*$/.exec(halfWidth(rule));
  if (!m) return (v) => filled(v) && compare(v, rule, at) === 0;
  const op = COMPARE[m[1] === '!=' ? '<>' : m[1] || '='];
  const other = readNumber(m[2]) || m[2];
  return (v) => (filled(v) || other === '') && (isNumber(v) === isNumber(other) || m[1] === '<>' || m[1] === '!=') && op(compare(v, other, at));
}
/** The values of `sums` (or of `where`) next to the ones in `where` that pass. */
function matching([where, rule, sums], at) {
  if (!where || !rule) fail('arguments');
  const column = (arg) => many([arg], { ...at, inRow: false });
  const test = passes(work(rule, at), at);
  const values = sums ? column(sums) : null;
  const all = column(where);
  return all.flatMap((v, i) => (test(v) ? [values ? values[i] : v] : []));
}
const one = (args, at, i = 0) => (args.length > i ? asNumber(work(args[i], at)) : fail('arguments'));
const whole = (way) => (args, at) => {
  const v = one(args, at);
  const by = 10 ** (args.length > 1 ? one(args, at, 1).n : 0);
  const n = v.unit === PERCENT ? v.n * 100 : v.n;
  const cut = tidy(way(tidy(n * by)) / by);
  return { ...v, n: v.unit === PERCENT ? tidy(cut / 100) : cut, places: Math.max(0, args.length > 1 ? one(args, at, 1).n : 0), fixed: false, least: 0 };
};

/** The largest value (way: 1) or the smallest (-1), as it was written. */
const extreme = (way) => (args, at) => {
  const list = many(args, at).filter(isNumber);
  const even = together(list);
  return list.length ? list[even.reduce((best, v, i) => ((v.n - even[best].n) * way > 0 ? i : best), 0)] : null;
};
/** ceil(47, 10): up to a whole number of tens. */
const steps = (way) => (args, at) => {
  if (args.length < 2) return whole(way)(args, at);
  const [v, by] = [one(args, at), one(args, at, 1)];
  if (!by.n) return fail('zero');
  const step = Math.abs(by.n);
  return { ...v, n: tidy(way(Number((v.n / step).toPrecision(12))) * step), places: by.places ?? 0, fixed: false };
};
const FUNCTIONS = {
  __proto__: null,
  sum: (args, at) => {
    const list = numbers(args, at);
    return like(list, total(list));
  },
  average: (args, at) => mean(numbers(args, at)),
  min: extreme(-1),
  max: extreme(1),
  count: (args, at) => number(many(args, at).filter(filled).length, { places: 0 }),
  median: (args, at) => {
    const list = numbers(args, at).sort((a, b) => a.n - b.n);
    const half = list.length >> 1;
    return !list.length ? null : list.length % 2 ? list[half] : mean(list.slice(half - 1, half + 1));
  },
  product: (args, at) => many(args, at).filter(isNumber).reduce((a, b) => (a ? times(a, b) : b), null),
  stdev: (args, at) => {
    const list = numbers(args, at);
    const middle = total(list) / list.length;
    return list.length < 2 ? null : like(list, Math.sqrt(total(list.map(({ n }) => ({ n: (n - middle) ** 2 }))) / (list.length - 1)), { places: null, fixed: false });
  },
  countif: (args, at) => number(matching(args.slice(0, 2), at).length, { places: 0 }),
  sumif: (args, at) => {
    const list = together(matching(args, at).filter(isNumber));
    return like(list, total(list));
  },
  averageif: (args, at) => mean(together(matching(args, at).filter(isNumber))),
  round: (args, at) => {
    const v = one(args, at);
    const to = args.length > 1 ? Math.trunc(one(args, at, 1).n) : 0;
    if (Math.abs(to) > 12) fail('arguments');
    return { ...v, n: v.unit === PERCENT ? tidy(round(v.n * 100, to) / 100) : round(v.n, to), places: Math.max(0, to), fixed: false, least: 0 };
  },
  floor: steps(Math.floor),
  ceil: steps(Math.ceil),
  roundup: whole((n) => Math.sign(n) * Math.ceil(Math.abs(n))),
  rounddown: whole(Math.trunc),
  abs: (args, at) => {
    const v = one(args, at);
    return { ...v, n: Math.abs(v.n) };
  },
  sqrt: (args, at) => {
    const { n } = one(args, at);
    return n < 0 ? fail('number', String(n)) : number(Math.sqrt(n));
  },
  mod: (args, at) => {
    const [a, b] = [one(args, at), one(args, at, 1)];
    return b.n === 0 ? fail('zero') : { ...a, n: tidy(a.n - b.n * Math.floor(tidy(a.n / b.n))), places: null, fixed: false };
  },
  /** percent(Price / sum(Price)): 0.25 as 25%. */
  percent: (args, at) => {
    const v = args.length ? work(args[0], at) : fail('arguments');
    return v == null ? null : { ...asNumber(v), unit: PERCENT, places: null, fixed: false, least: 0 };
  },
  if: (args, at) => {
    if (args.length < 2) fail('arguments');
    return isTrue(work(args[0], at)) ? work(args[1], at) : args[2] ? work(args[2], at) : null;
  },
  and: (args, at) => args.every((arg) => isTrue(work(arg, at))),
  or: (args, at) => args.some((arg) => isTrue(work(arg, at))),
  not: (args, at) => !isTrue(args.length ? work(args[0], at) : fail('arguments')),
  today: () => today(),
};
/** The functions that make one value of a whole list. */
export const LISTS = new Set(['sum', 'average', 'min', 'max', 'count', 'median', 'product', 'stdev']);
/** The words for what a table or a list comes to: a function's own name and others for it. */
const OUTCOMES = {
  sum: ['sum', 'total', '合計', '総計', '合计', '总计', '總計', '加總'],
  average: ['average', 'avg', 'mean', '平均', '平均値', '平均值'],
  median: ['median', '中央値', '中位数', '中位數'],
  min: ['min', '最小', '最小値', '最小值'],
  max: ['max', '最大', '最大値', '最大值'],
  count: ['count', '個数', '个数', '個數'],
};
export const TOTALS = OUTCOMES.sum;
/** Each of these words -> its function. */
export const outcomes = new Map(Object.entries(OUTCOMES).flatMap(([name, words]) => words.map((word) => [word, name])));
const TOTAL = /^(?:(?:grand |sub)?totals?|sum|[合總总総小]計|[合总小]计|計)\s*[:：]?$/i;
/** Whether that is what people call a row that adds up the others: Total, or **Grand total:** */
export const isTotal = (text) => text.length <= 60 && TOTAL.test(text.replace(/^[*_]+|[*_]+$/g, '').trim());
const SAME = { __proto__: null, ...Object.fromEntries(outcomes), add: 'sum', counta: 'count', multiply: 'product', ceiling: 'ceil', smallest: 'min', largest: 'max' };
/** The function a word names, or undefined. */
export const isFunction = (word) => (FUNCTIONS[word] ? word : SAME[word]);

// ---- Changing what a formula is about --------------------------------------------------------------------------------

/**
 * The formula with other names and cells in it, the rest of it as it was written. name(key): what the name is called now
 * (undefined: the same); row(n), col(i): where they are now, null when they are gone; rows(a, b), cols(a, b): where a range is
 * now, when that isn't where its ends are; by: [rows, columns] to move on by, as a copied formula does ($B$2 stays).
 */
export function rewrite(source, { name, row = (n) => n, col = (i) => i, rows: rowsOf, cols: colsOf, by }, options = {}) {
  let list;
  try {
    list = tokens(source, options);
  } catch {
    return source; // (not a formula yet)
  }
  let out = '';
  let from = 0;
  const put = (token, text) => {
    out += source.slice(from, token.start) + text;
    from = token.end;
  };
  if (by) {
    const on = (sign, i, n, least) => (sign ? i : i + n < least ? null : i + n);
    for (const token of list) {
      const text = source.slice(token.start, token.end);
      const [, a, b] = /^(\$?)[a-z]+:?(\$?)/i.exec(text) || [];
      if (token.type === 'cell') {
        const [r, c] = [on(b, token.row, by[0], 1), on(a, token.col, by[1], 0)];
        put(token, r == null || c == null ? '#REF!' : `${a}${letterOf(c)}${b}${r}`);
      } else if (token.type === 'columns') {
        const [c, d] = [on(a, token.a, by[1], 0), on(b, token.b, by[1], 0)];
        put(token, c == null || d == null ? '#REF!' : `${a}${letterOf(c)}:${b}${letterOf(d)}`);
      }
    }
    return out + source.slice(from);
  }
  const cell = ({ start, end }, r, c) => {
    // ($B$2 keeps its signs)
    const [, a, b] = /^(\$?)[a-z]+(\$?)/i.exec(source.slice(start, end)) || [];
    return `${a || ''}${letterOf(c)}${b || ''}${r}`;
  };
  // A range loses the rows and columns that go, and is gone with the last of them.
  const ends = (a, b, now, moved) => {
    let [low, high] = a <= b ? [a, b] : [b, a];
    if (moved) return moved(low, high);
    while (low <= high && now(low) == null) low++;
    while (high > low && now(high) == null) high--;
    return low <= high ? [now(low), now(high)] : null;
  };
  for (let i = 0; i < list.length; i++) {
    const token = list[i];
    const isName = token.type === 'name' && token.name && !(isFunction(token.name.key) && options.own?.(token.name, list.length === 1));
    const to = isName ? name?.(token.name.key) : undefined;
    if (to !== undefined) put(token, quoted(to));
    if (token.type === 'columns') {
      const now = ends(token.a, token.b, col, colsOf);
      const [, a, b] = /^(\$?)[a-z]+:(\$?)/i.exec(source.slice(token.start, token.end)) || [];
      if (!now || now[0] !== token.a || now[1] !== token.b) put(token, now ? `${a || ''}${letterOf(now[0])}:${b || ''}${letterOf(now[1])}` : '#REF!');
    }
    if (token.type !== 'cell') continue;
    const other = list[i + 1]?.type === ':' && list[i + 2]?.type === 'cell' ? list[i + 2] : null;
    if (!other) {
      const [r, c] = [row(token.row), col(token.col)];
      if (r !== token.row || c !== token.col) put(token, r == null || c == null ? '#REF!' : cell(token, r, c));
      continue;
    }
    const rows = ends(token.row, other.row, row, rowsOf && ((a, b) => rowsOf(a, b, token.col === other.col)));
    const cols = ends(token.col, other.col, col, colsOf);
    if (!rows || !cols) {
      put({ start: token.start, end: other.end }, '#REF!');
    } else if (rows[0] !== token.row || rows[1] !== other.row || cols[0] !== token.col || cols[1] !== other.col) {
      put(token, cell(token, rows[0], cols[0]));
      put(other, cell(other, rows[1], cols[1]));
    }
    i += 2;
  }
  return out + source.slice(from);
}
