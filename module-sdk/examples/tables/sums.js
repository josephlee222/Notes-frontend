// The text of a ```calc block: lines of sums, each worked out with what the lines above it say.
//
//   Rent = 1,200                 a name for what comes after it, which the lines under it can use
//   Food: $85 * 4                the same with a colon
//   Both = Rent + Food
//   20% of 350                   a sum of its own
//   # Trip                       a heading (# or //): `total` starts afresh
//   Hotel = 3 * $95
//   total                        every result above, up to a heading or an empty line (and average, median, min, max, count; 合計 is total, too)
//   Each = total / 2             in a sum: the last `total` line under this heading, or else the results above; `prev` is the last result
//   Just some words              no result
//
// Which lines are sums:
// - With = the line is meant as one, so what is wrong with it shows: “A = B” says that there is nothing called B. (Not in
//   web addresses. In “2 + 2 = 4” both sides are sums; then it says whether that is so.)
// - Any other line, and what comes after a colon, only is one when all of it reads as a sum, every word in it is a known
//   name, function or unit, and there is something to count with: “Rent * 2”, “20% of 350”, “350”. So “Call mum at 5”,
//   “Meeting 10:30”, “3/4 cup sugar”, “https://…” and “Food + drinks” stay words, without a complaint.
// - A number with a word after it is an amount when the word is a measure or a currency (“500 g”), or after a name (“Eggs: 2 large”);
//   “2 eggs” are words.
// - One that only stops too early (“3 *”, “(2 + 3”) is a sum that isn’t finished.
//
// What `total` adds up: the result of every line, once, also of one that is itself worked out from others (“Both” above), like
// other calculators on paper do. Not a line that is just `total` or `average`, with or without a name; not days, and
// not percentages when there is anything else (9% isn't an amount). An empty line right above `total` doesn't cut it off.
//
// Everything here is plain functions of the text. Changes give the new text, or null when the line they are about is gone.
import { FormulaError, isFunction, nameKey, outcomes, read, tokens, TOTALS, work } from './formula.js';
import { halfWidth, leastOf, number, placesOf, readNumber, round, writeNumber } from './numbers.js';
import { alike, clashOf, isMeasure, isMoney, isSpan, PERCENT, shared } from './units.js';

// A longer line is no sum to read in a note.
const LONGEST = 1000;
const HEADING = /^(?:#+(?!\d)|\/\/)\s*/;
// "- Rent = 5", "1. Rent = 5", "- [ ] Rent = 5": the name is Rent.
const BULLET = /^(?:[-*+•–]|\d{1,3}[.)])\s+(?:\[[ xX]\]\s*)?/;
const PREVIOUS = ['prev', 'previous'];
// Units an amount can have without a name in front of it, besides the ones in units.js. (And three capitals: EUR.)
const MEASURES = new Set('gal pt w kw kwh cal kcal j kj °c °f m² km² m³'.split(' '));
// "5 pm" and "5th" after a colon say when.
const CLOCK = /^(?:am|pm|st|nd|rd|th|uhr|時|点|點|月|日|号|號)$/i;
const OWN_DAY = /^\d{1,2}([/.-])\d{1,2}\1(?:\d{4}|\d{2})$/;
// After a colon "555-123-4567", "5-10", "12/25" and "24/7" aren't sums either: several parts, or up to something larger.
const TIGHT = /^\d+(?:[-/]\d+)+$/;
const isLabel = (text) => TIGHT.test(text) && (text.split(/[-/]/).length > 2 || text === '24/7' || /^\d{5}-\d{4}$/.test(text) || +text.split(/[-/]/)[0] < +text.split(/[-/]/)[1]);

// ---- Reading a line --------------------------------------------------------------------------------------------------

const unfinished = () => new FormulaError('syntax');
const NOTE = { kind: 'note', name: '', formula: '', spans: [] };
const EMPTY = { ...NOTE, kind: 'empty' };

/** How the formulas here are read: they may use these names, there are no cells, and a word after a number is its unit. */
const withNames = (names) => ({ names, cells: false, units: true });

const KINDS = { number: 'number', '%': 'number', text: 'quote' };
/** Where the words, numbers and signs of a formula are in its line. */
const spansOf = (list, from) =>
  list.map(({ type, start, end, name, word }) => {
    const kind = type === 'name' ? (name ? 'name' : 'unknown') : type === 'word' ? (isFunction(word) ? 'function' : 'unknown') : KINDS[type] || 'sign';
    return { type: kind, start: from + start, end: from + end };
  });
/** A text without the space around it, and where it starts in its line. */
const trimmed = (raw, from = 0, to = raw.length) => {
  const text = raw.slice(from, to);
  return { text: text.trim(), from: from + text.length - text.trimStart().length };
};

/** A line that is just `total`, `average`... */
function aloneIn({ text, from }) {
  const word = nameKey(text.replace(/\s*\(\s*\)$/, ''));
  return outcomes.has(word) ? { alone: word, formula: text, tree: { type: 'call', name: outcomes.get(word), args: [] }, spans: [{ type: 'function', start: from, end: from + text.length }] } : null;
}
/** What comes after =: a sum, or what is wrong with it. */
function sumIn(part, names, math) {
  const { text, from } = part;
  const alone = aloneIn(part);
  if (alone) return alone;
  const value = !(math && /^[(（]/.test(text)) && readNumber(text); // (x = (5) is 5; only an amount after a colon is below zero in brackets)
  if (value) return { formula: text, tree: { type: 'value', value }, spans: [{ type: 'number', start: from, end: from + text.length }] };
  let spans = [];
  try {
    spans = spansOf(tokens(text, withNames(names)), from);
    return { formula: text, tree: read(text, withNames(names)), spans };
  } catch (error) {
    if (!(error instanceof FormulaError)) throw error;
    return { formula: text, error, spans };
  }
}
/** The same for a text that may be just words: null then. named: it comes after a name. */
function sumOrWords(part, names, named) {
  const { text, from } = part;
  if (!text || OWN_DAY.test(text) || (named && isLabel(halfWidth(text)) && !readNumber(text)) || /(?:^|[^\d.,:/-])(?<!\d[ \u00a0\u202f'’])0\d/.test(text)) return null;
  const value = readNumber(text);
  if (value) {
    const unit = value.unit.after.trim();
    const known = !/\p{L}/u.test(unit) || isMoney(value.unit) || isMeasure(unit) || isSpan(unit) || MEASURES.has(unit.toLowerCase()) || /^[A-Z]{3}$/.test(unit);
    return (known || named) && !CLOCK.test(unit) ? sumIn(part, names, !named) : null;
  }
  let list;
  try {
    list = tokens(text, withNames(names));
  } catch {
    return null;
  }
  if (list.some(({ type, word, name }) => (type === 'word' && !isFunction(word)) || (type === 'name' && !name))) return null;
  if (list.length === 1 && list[0].type === 'number' && !named) return null; // (2 strawberries)
  if (!list.some(({ type, word }) => type === 'number' || type === 'name' || word === 'today')) return null;
  const spans = spansOf(list, from);
  try {
    return { formula: text, tree: read(text, withNames(names)), spans };
  } catch (error) {
    return error.code === 'deep' || (error.code === 'syntax' && !error.about) ? { formula: text, error, spans } : null;
  }
}

/** Where the = is that sets a name apart, or -1. (Not in <=, != and =>.) */
function equalsIn(raw) {
  const m = /(?:^|[^<>!=＜＞！＝])[=＝](?![=>＝＞])/.exec(raw);
  return m ? m.index + m[0].length - 1 : -1;
}
/** The colons that may do so. (Not in 10:30.) */
function* colonsIn(raw) {
  let n = 0;
  for (let i = raw.search(/[:：]/); i >= 0 && n < 5; n++) {
    if (raw[i] === '：' || !(/\d/.test(raw[i - 1] || '') && /\d/.test(raw[i + 1] || ''))) yield i;
    const next = raw.slice(i + 1).search(/[:：]/);
    i = next < 0 ? -1 : i + 1 + next;
  }
}

/** A line's kind, name and formula. names: the ones above that are in it, as [{ key }]. */
function readLine(raw, names) {
  const whole = trimmed(raw);
  const { text } = whole;
  if (!text) return EMPTY;
  const [sign] = HEADING.exec(text) || [];
  if (sign) return { ...NOTE, kind: 'heading', spans: sign === text ? [] : [{ type: 'sign', start: whole.from, end: whole.from + sign.length }] };
  if (raw.length > LONGEST || !/[\p{L}\p{N}]/u.test(text) || text.includes('://') || /(?:^|\s)www\./i.test(text)) return NOTE;

  const line = (at, sum) => {
    const label = trimmed(raw, 0, at);
    const bullet = BULLET.exec(label.text)?.[0].length || 0;
    const name = label.text.slice(bullet);
    const start = label.from + bullet;
    const spans = [{ type: 'sign', start: at, end: at + 1 }, ...sum.spans];
    if (name) spans.unshift({ type: 'label', start, end: start + name.length });
    return { ...NOTE, ...sum, kind: 'sum', name, spans };
  };
  const at = equalsIn(raw);
  if (at >= 0) {
    const left = trimmed(raw, 0, at);
    const right = trimmed(raw, at + 1);
    // "2 + 3 =" and "2 + 2 = 4": it isn't a name when it says something by itself.
    const sum = /[^\p{L}\p{M}\s_]/u.test(left.text) ? sumOrWords(left, names) : null;
    const complete = sum?.tree && sum.tree.type !== 'name' ? sum : null;
    if (!right.text) {
      const own = complete || aloneIn(left);
      if (own) return { ...NOTE, ...own, kind: 'sum', spans: [...own.spans, { type: 'sign', start: at, end: at + 1 }] };
      return line(at, { error: unfinished(), spans: [] });
    }
    return complete ? { ...NOTE, ...sumIn(whole, names), kind: 'sum' } : line(at, sumIn(right, names, true));
  }
  for (const colon of colonsIn(raw)) {
    const left = trimmed(raw, 0, colon);
    const right = trimmed(raw, colon + 1);
    if (!/\p{L}/u.test(left.text)) continue;
    const own = !right.text && aloneIn(left);
    if (own) return { ...NOTE, ...own, kind: 'sum', spans: [...own.spans, { type: 'sign', start: colon, end: colon + 1 }] };
    const sum = aloneIn(right) || sumOrWords(right, names, true);
    if (sum) return line(colon, sum);
  }
  const sum = aloneIn(whole) || sumOrWords(whole, names);
  return sum ? { ...NOTE, ...sum, kind: 'sum' } : NOTE;
}

// ---- Names -----------------------------------------------------------------------------------------------------------

// A block is read again on every key press, and it can have hundreds of names. So a line only gets to see the ones it has in
// it, which are found by their words: a name of n words is n words in a row there. (Later words only make it a label.)
const MOST_WORDS = 12;
const wordsOf = (text) => halfWidth(text).toLowerCase().match(/[\p{L}\p{M}_]+|\p{N}+/gu) || [];
const NEVER = new Set(['of', 'and', 'or', 'not']);

function nameList() {
  const values = new Map(); // key -> { value, error }
  const byWords = new Map(); // "day 1 food" -> the keys with these words
  let longest = 0;
  return {
    get: (key) => values.get(key),
    set(name, result) {
      const key = nameKey(name);
      const words = values.has(key) || NEVER.has(key) ? [] : wordsOf(key);
      if (words.length && words.length <= MOST_WORDS) {
        const id = words.join(' ');
        byWords.set(id, [...(byWords.get(id) || []), key]);
        longest = Math.max(longest, words.length);
      }
      values.set(key, result);
    },
    /** From here on the word means what it always does. */
    forget(key) {
      if (!values.delete(key)) return;
      byWords.set(key, byWords.get(key).filter((k) => k !== key));
    },
    /** The names in a line with these words. */
    in(words) {
      const keys = [];
      for (let i = 0; i < words.length; i++) {
        let id = '';
        for (let k = i; k < words.length && k < i + longest; k++) {
          id += (id && ' ') + words[k];
          for (const key of byWords.get(id) || []) if (!keys.includes(key)) keys.push(key);
        }
      }
      return keys;
    },
  };
}

// Lines as they were read before, by their text: reading one takes longer than working it out.
const kept = new Map();
function known(raw, names, previous) {
  let entry = kept.get(raw);
  if (!entry) {
    if (kept.size > 5000) kept.clear();
    kept.set(raw, (entry = { words: raw.length > LONGEST ? [] : wordsOf(raw), id: null, line: null }));
  }
  const keys = names.in(entry.words);
  if (previous) for (const word of PREVIOUS) if (entry.words.includes(word) && !keys.includes(word)) keys.push(word);
  const id = keys.join('\n');
  if (entry.id !== id) Object.assign(entry, { id, line: readLine(raw, keys.map((key) => ({ key }))) });
  return entry.line;
}

// ---- Working it out --------------------------------------------------------------------------------------------------

/** Adds up one number after the other, so that a `total` under each of a thousand lines isn't a thousand times the work. (Like
 *  sum() in formula.js: without the dust of binary fractions.) Each unit has a sum of its own until someone asks. */
function adding() {
  const sums = new Map(); // unit -> { n, unit, places, fixed, least, lost }
  return {
    count: 0,
    add(v) {
      let sum = sums.get(v.unit);
      if (!sum) sums.set(v.unit, (sum = { ...number(0, { unit: v.unit, places: 0, fixed: true }), lost: 0 }));
      const y = v.n - sum.lost;
      const next = sum.n + y;
      sum.lost = next - sum.n - y;
      sum.n = next;
      sum.places = sum.places == null || v.places == null ? null : Math.max(sum.places, v.places);
      sum.fixed &&= v.fixed;
      sum.least = leastOf([sum, v]);
      this.count++;
    },
    total() {
      const all = [...sums.values()];
      const list = alike(all);
      if (!list) throw new FormulaError('units', clashOf(all));
      const places = list.some((v) => v.places == null) ? null : Math.max(0, ...list.map((v) => v.places));
      return number(list.reduce((n, v) => n + v.n, 0), { unit: shared(list), places, fixed: list.every((v) => v.fixed), least: leastOf(list) });
    },
  };
}
const isNumber = (v) => v != null && typeof v === 'object';
const isAmount = (v) => isNumber(v) && !v.unit.date && v.unit !== PERCENT;
/** The results since the last heading or empty line. */
const results = () => ({ all: [], amounts: adding(), rates: adding(), broken: null });
function put(part, value) {
  part.all.push(value);
  if (isNumber(value) && !value.unit.date) (value.unit === PERCENT ? part.rates : part.amounts).add(value);
}
const totalOf = ({ amounts, rates }) => (amounts.count ? amounts : rates).total();
/** What `average` and the others look at: amounts, or else percentages, or else days. */
const mostlyOf = ({ all, amounts, rates }) => (amounts.count ? all.filter(isAmount) : rates.count ? all.filter((v) => v.unit === PERCENT) : all.filter(isNumber));

/**
 * The text line by line: { line, raw, kind: 'sum' | 'note' | 'heading' | 'empty', name, formula, value, text, error, because,
 * alone, spans }. value: a number of numbers.js, a text, true, false or null; text: how it shows; error: a FormulaError, for a
 * sum that doesn't work out; because: the name of the line above that is to blame for it, if it is one; alone: the word of a
 * line that is just `total`, `average`...; spans: [{ type, start, end }], where its parts are (label, name, number, function,
 * unknown, quote, sign), the same list as long as they stay the same.
 */
export function readLines(code, { yes = 'Yes', no = 'No' } = {}) {
  const names = nameList();
  let part = results();
  let ended = false; // an empty line came after these results: the next one starts afresh
  let shown = null; // the last `total` under this heading, and anywhere
  let last = null;
  let previous = null;
  let asking = '';
  let blamed = '';
  const write = (v) => (typeof v === 'boolean' ? (v ? yes : no) : typeof v === 'string' ? v : v == null ? '' : writeNumber(v));

  const valueOf = (name) => {
    if (name.value) return name.value;
    const own = names.get(name.key);
    if (own?.error) {
      blamed = own.because || own.name;
      throw own.error;
    }
    return own ? own.value : previous;
  };
  // (What a line above can't say, nothing made of them all can.)
  const whole = () => {
    if (!part.broken) return;
    blamed = part.broken.because || part.broken.name;
    throw part.broken.error;
  };
  const at = {
    write,
    name: valueOf,
    column: (name) => [valueOf(name)],
    above: () => whole() || (asking === 'count' ? part.all : mostlyOf(part)),
    once: (node, make) => {
      if (node.name === 'sum' && !node.args.length) return shown || whole() || (part.all.length ? totalOf(part) : last || totalOf(part));
      asking = node.name;
      return make();
    },
  };

  return code.split('\n').map((raw, i) => {
    const { tree, ...line } = known(raw, names, previous);
    const out = { line: i, raw, value: null, text: '', error: null, because: '', alone: '', ...line };
    if (out.kind === 'empty') ended = true;
    if (out.kind === 'heading') {
      part = results();
      ended = false;
      shown = null;
    }
    if (out.kind !== 'sum') return out;
    if (tree) {
      blamed = '';
      try {
        if (out.alone) whole();
        out.value = (out.alone && tree.name === 'sum' ? totalOf(part) : work(tree, at)) ?? null;
        out.text = write(out.value);
      } catch (error) {
        if (!(error instanceof FormulaError)) throw error;
        out.error = error;
        out.because = blamed;
      }
    }
    if (out.alone) {
      if (tree.name === 'sum') {
        shown = last = out.value;
        for (const word of TOTALS) names.forget(word);
      } else names.forget(out.alone);
    } else if (out.error) {
      if (ended) part = results();
      ended = false;
      part.broken ||= out;
    } else if (out.value != null) {
      if (ended) part = results();
      ended = false;
      put(part, out.value);
    }
    if (out.value != null) previous = out.value;
    if (out.name) names.set(out.name, out);
    return out;
  });
}

/** A result to put somewhere else: "1200.5" for $1,200.50, as spreadsheets and calculators take it. */
export function plainText(value, { yes = 'Yes', no = 'No' } = {}) {
  if (typeof value === 'boolean') return value ? yes : no;
  if (!isNumber(value)) return value ?? '';
  const { n, unit, places, fixed } = value;
  if (unit.date || !Number.isFinite(n)) return writeNumber(value);
  const digits = Math.min(fixed && places != null ? places : placesOf(value), 12);
  return round(unit === PERCENT ? n * 100 : n, digits).toFixed(digits) + (unit === PERCENT ? '%' : '');
}

// ---- Changes ---------------------------------------------------------------------------------------------------------
// Someone else may have changed the text meanwhile, so a change says which line it is about by its number and what it
// said then, { line, raw }: the nearest one that still says so. A new text with several lines in it is several lines.

export const spotOf = (code, line) => ({ line, raw: code.split('\n')[line] });
/** Where that line is now, or -1. */
export function lineNow(code, { line, raw }) {
  const lines = code.split('\n');
  for (let by = 0; by <= Math.max(line, lines.length - 1 - line); by++) {
    if (lines[line - by] === raw) return line - by;
    if (lines[line + by] === raw) return line + by;
  }
  return -1;
}
/** Where something goes in this text that came before line i of the text it was: under the nearest line above it that is still there. */
export function placeIn(code, was, i) {
  if (!code) return 0;
  const lines = was.split('\n');
  for (let k = i - 1; k >= Math.max(0, i - 50); k--) {
    const line = lines[k].trim() || k === i - 1 ? lineNow(code, { line: k, raw: lines[k] }) : -1;
    if (line >= 0) return line + 1;
  }
  return i > 50 ? Math.min(i, code.split('\n').length) : 0;
}
const change = (code, at, edit) => {
  const i = lineNow(code, at);
  if (i < 0) return null;
  const lines = code.split('\n');
  edit(lines, i);
  return lines.join('\n');
};

/** A line with a new text; with several lines in it, it is split. */
export const setLine = (code, at, text) => change(code, at, (lines, i) => lines.splice(i, 1, text));
/** A new line under that one; at: null puts it above all others. */
export const addAfter = (code, at, text) => (at && code ? change(code, at, (lines, i) => lines.splice(i + 1, 0, text)) : insertAt(code, 0, text));
/** A new line that becomes number i, or the last one. */
export function insertAt(code, i, text) {
  if (!code) return text;
  const lines = code.split('\n');
  lines.splice(i, 0, text);
  return lines.join('\n');
}
export const removeLine = (code, at) => change(code, at, (lines, i) => lines.splice(i, 1));
/** Put a line at the end of the one above it; text: what it says by now. */
export const joinLine = (code, at, text = at.raw) => change(code, at, (lines, i) => i > 0 && lines.splice(i - 1, 2, lines[i - 1] + text));
