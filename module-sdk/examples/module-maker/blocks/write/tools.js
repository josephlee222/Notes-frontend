// The small pieces that code is put together from. A value is { code, order, type, … }: order says how tightly it holds together, so that brackets go only where
// they are needed.
import { printKey, quote } from '../../model/print.js';
import { ANY } from '../types.js';

export const ATOM = 0; // names, calls, texts, numbers
export const UNARY = 4; // -a, !a
export const AWAIT = 4.5;
export const POWER = 5;
export const TIMES = 6;
export const PLUS = 7;
export const LESS = 8;
export const SAME = 9;
export const AND = 10;
export const OR = 11;
export const CHOICE = 12; // a ? b : c, and (a) => b

/** more: literal (the text or number that it is), words ({ text, values } of a text that is translated), maybe (it may be missing), sure (a day that is surely one). */
export const value = (code, type = ANY, order = ATOM, more) => ({ code, type, order, ...more });
/** Its code, in brackets where it holds together less than needed. */
export const inside = (v, order) => (v.order <= order ? v.code : `(${v.code})`);
export const isOf = (v, ...kinds) => kinds.includes(v.type?.kind);
/** What may be missing, in a text: nothing, and not the word "undefined". */
export const orEmpty = (v) => (v.code === 'null' ? value("''") : v.maybe ? { ...v, code: `${inside(v, OR)} ?? ''`, order: CHOICE } : v);

const SIGNS = { '+': PLUS, '-': PLUS, '*': TIMES, '/': TIMES, '%': TIMES, '**': POWER, '<': LESS, '<=': LESS, '>': LESS, '>=': LESS, '===': SAME, '!==': SAME, '&&': AND, '||': OR };
/** a + b. What is right of a minus keeps its brackets, and so does a minus left of **. */
export function joined(a, sign, b, type) {
  const order = SIGNS[sign];
  const numbers = isOf(a, 'number') && isOf(b, 'number');
  const loose = sign === '&&' || sign === '||' || (numbers && (sign === '+' || (sign === '*' && b.sign === '*'))) ? order : order - 1;
  const left = inside(a, sign === '**' ? ATOM : order === SAME || order === LESS ? order - 1 : order);
  return value(`${left} ${sign} ${inside(b, sign === '**' ? order : loose)}`, type, order, { sign, sides: [a, b] });
}
/** The field of a thing: item.title, or what it says at a name that is no name for code. */
export const memberOf = (v, key) => {
  const name = printKey(key);
  const dotted = name === key;
  // (A number has no fields, but 5.title couldn't even be read; and nothing has none, which isn't a mistake in a gap that is still empty.)
  const of = /^[\d.]/.test(v.code) ? `(${v.code})` : inside(v, ATOM);
  return `${of}${v.maybe || v.code === 'null' ? '?.' : dotted ? '.' : ''}${dotted ? key : `[${name}]`}`;
};
/** Whether it is a name or the field of one: it can be used twice, and stand on both sides of =. */
export const isName = (v) => v.code !== 'null' && /^[\p{L}_$][\p{L}\p{N}_$.]*$/u.test(v.code);

const LINE = 100;
/** An object: pairs of a name and its code, { item, by: 2 }. On several lines where it is long. */
export function object(pairs) {
  if (!pairs.length) return '{}';
  const all = pairs.map(([key, code]) => (key === code ? code : `${printKey(key)}: ${code}`));
  const line = `{ ${all.join(', ')} }`;
  return line.length < LINE && !line.includes('\n') ? line : `{\n${indent(all.map((one) => `${one},`)).join('\n')}\n}`;
}
export const textValue = (text, type) => value(quote(text), type, ATOM, { literal: text });

/** Whether a text in `…` is still open at the end of this line. */
function staysOpen(line, open) {
  let quoted = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '\\') i++;
    else if (open) open = c !== '`';
    else if (quoted) quoted = c === quoted ? '' : quoted;
    else if (c === '`') open = true;
    else if (c === "'" || c === '"') quoted = c;
    else if (c === '/' && line[i + 1] === '/') return false;
  }
  return open;
}
/** Lines two spaces further in; not those inside a text that goes over several. */
export const indent = (lines) => {
  let open = false;
  return lines.flatMap((line) => line.split('\n')).map((line) => {
    const was = open;
    open = staysOpen(line, open);
    return was || !line ? line : `  ${line}`;
  });
};
/** if (…) { … }, or on one line where what is inside is one short thing. short: whether that may be. */
export function around(head, lines, short = false) {
  if (short && lines.length === 1 && !/^(?:const|let|if|for|while|try|async|function|\/\/)\b|^\/\//.test(lines[0]) && !lines[0].includes('\n') && head.length + bare(lines[0]).length < LINE) return [`${head}${EMPTY_HEAD} ${lines[0]}`];
  return lines.length ? [`${head} {`, ...indent(lines), '}'] : [`${head} {}`];
}

// (Which block a line comes from goes with it behind a sign that no code has, until the file is done. Two blocks share a line where an `if` has one short thing inside: the outer
// one is then behind its head, with the sign twice.)
const MARK = /\0([^\0]*)\0/g;
const HEAD = /\0\0([^\0]*)\0\0/g;
const EMPTY_HEAD = '\0\0\0\0';
export function marked(line, id) {
  if (!id) return line;
  const own = String(id).replace(/[\0\r\n\u2028\u2029]/g, ''); // (Lines are cut and put together while it is in there.)
  const headed = line.replace(EMPTY_HEAD, () => `\0\0${own}\0\0`);
  return headed.replace(HEAD, '').includes('\0') ? headed : headed.replace(/^[^\n]*/, (first) => `${first}\0${own}\0`);
}
export const bare = (line) => line.replace(HEAD, '').replace(MARK, '');
/** { code, lines: [the id of the block of each line, or ''], heads: { line: the id of the block that the `if` in it is } } */
export function unmarked(text) {
  let now = '';
  const heads = {};
  const lines = text.split('\n').map((line, i) => {
    const head = [...line.matchAll(HEAD)][0]?.[1];
    if (head) heads[i + 1] = head;
    return (now = [...line.replace(HEAD, '').matchAll(MARK)].at(-1)?.[1] || (line.trim() ? now : ''));
  });
  return { code: bare(text), lines, heads };
}
