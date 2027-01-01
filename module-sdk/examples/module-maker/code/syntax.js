// What is wrong with code that can't be read, in plain words and at its place. Acorn says "Unexpected token" somewhere behind the mistake; people need to know which
// bracket is still open, and that a text has no end.
import { tokenizer } from 'acorn';
import { t } from '../../../kit/texts.js';
import { AS, lineAt, parse } from './parse.js';

const OPENS = { '(': ')', '[': ']', '{': '}', '${': '}' };
const CLOSES = new Set([')', ']', '}']);
// What Japanese and Chinese keyboards write, and word processors: it looks the same, and isn't.
const WIDE = { '（': '(', '）': ')', '｛': '{', '｝': '}', '［': '[', '］': ']', '；': ';', '：': ':', '，': ',', '、': ',', '。': '.', '．': '.', '！': '!', '＝': '=', '＋': '+', '－': '-', '＊': '*', '／': '/', '＜': '<', '＞': '>', '？': '?', '＆': '&', '｜': '|', '％': '%', '“': '"', '”': '"', '„': '"', '＂': '"', '‘': "'", '’': "'", '＇': "'", '「': "'", '」': "'", '｀': '`', '＿': '_' };
for (let i = 0; i < 10; i++) WIDE[String.fromCharCode(0xff10 + i)] = String(i);

/** The brackets of the code: { open: those that are open at `until`, innermost last, wrong: the first that doesn't fit }. */
function brackets(code, until = code.length) {
  const open = [];
  try {
    for (const token of tokenizer(code, AS)) {
      if (token.start >= until) break;
      const { label } = token.type;
      if (OPENS[label]) open.push({ label, start: token.start, end: token.end });
      else if (CLOSES.has(label)) {
        if (!open.length || OPENS[open.at(-1).label] !== label) return { open, wrong: { label, start: token.start, end: token.end } };
        open.pop();
      }
    }
  } catch {
    // (A text without an end: what is behind it can't be told.)
  }
  return { open, wrong: null };
}

/** The word or sign that stands here. */
function wordAt(code, pos) {
  const rest = code.slice(pos, pos + 60);
  return /^(?:[\p{L}\p{N}_$]+|'[^'\n]*'?|"[^"\n]*"?|=>|[=!]==?|&&|\|\||\?\?|\+\+|--|\S)/u.exec(rest)?.[0] || '';
}
const before = (code, pos) => code.slice(Math.max(0, pos - 300), pos);

/** All wide signs of the line that aren't in a text or a comment: [{ from, to, insert }]. */
function narrow(code, pos) {
  const start = code.lastIndexOf('\n', pos - 1) + 1;
  const end = code.indexOf('\n', pos) < 0 ? code.length : code.indexOf('\n', pos);
  const changes = [];
  const line = code.slice(start, end);
  for (const { 0: piece, index } of line.matchAll(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`|\/\/.*|[^]/gu)) if (WIDE[piece]) changes.push({ from: start + index, to: start + index + piece.length, insert: WIDE[piece] });
  return changes;
}

function explain(code, error) {
  const message = error.message.replace(/ \(\d+:\d+\)$/, '');
  const pos = Math.min(error.pos, code.length);
  const at = (from, to, text, fix) => ({ from, to: Math.max(to, from), text, fix });
  const here = (text, fix) => at(pos, pos + (wordAt(code, pos).length || 1), text, fix);
  const lineEnd = code.indexOf('\n', pos) < 0 ? code.length : code.indexOf('\n', pos);
  const given = (pattern) => pattern.exec(message)?.[1];

  const sign = [...(given(/^Unexpected character '(.+)'/u) || '')][0];
  if (sign) {
    if (!WIDE[sign]) return here(t('“{sign}” is no sign of the language', { sign }));
    return at(pos, pos + sign.length, t('“{sign}” is a wide sign. Code needs the plain one: {plain}', { sign, plain: WIDE[sign] }), { label: t('Write {plain}', { plain: WIDE[sign] }), changes: narrow(code, pos) });
  }
  if (/^Unterminated string/.test(message)) return at(pos, lineEnd, t('This text has no end. A {quote} is missing.', { quote: code[pos] }));
  if (/^Unterminated template/.test(message)) return at(code.lastIndexOf('`', pos), lineEnd, t('This text has no end. A {quote} is missing.', { quote: '`' }));
  if (/^Unterminated comment/.test(message)) return at(pos, pos + 2, t('This comment has no end. It ends with */'));
  if (/^Unterminated regular/.test(message)) return here(t('This pattern has no end. A / is missing.'));
  const twice = given(/^Identifier '(.+)' has already been declared/);
  if (twice) return here(t('“{name}” is there already. Give this one another name.', { name: twice }));
  const lost = given(/^Export '(.+)' is not defined/);
  if (lost) return here(t('There is no “{name}” in this file to export', { name: lost }));
  if (/outside an async function|^Cannot use 'await'|^Cannot use keyword 'await'/.test(message)) return here(t('“await” only works in a function with “async” before it'), asyncFix(code, pos));
  if (/keyword|reserved/i.test(message)) return here(t('“{name}” is a word of the language. Take another name.', { name: wordAt(code, pos) }));
  if (/^'return' outside/.test(message)) return here(t('“return” only works in a function'));
  if (/^Unsyntactic (break|continue)/.test(message)) return here(t('“{name}” only works in a loop', { name: given(/(break|continue)/) }));
  if (/^'import' and 'export' may only/.test(message)) return here(t('“{name}” has to stand by itself, outside of all brackets. Is a } missing before it?', { name: wordAt(code, pos) }));
  if (/^(?:Assigning to|Binding) rvalue/.test(message)) return here(t('Nothing can be put in here. To compare two things, write ==='));
  if (/^Identifier directly after number/.test(message)) return here(t("A name can't begin with a number"));
  if (/^Invalid regular|^Invalid number|^Bad|^Octal|^Invalid/.test(message)) return here(t("This isn't written right"));

  // What is left is something where nothing of its kind can be. Mostly that is about a bracket before it.
  const { open } = brackets(code, pos);
  const word = wordAt(code, pos);
  const last = open.at(-1);
  if (!word) {
    if (last) return at(last.start, last.end, t('This {open} is never closed. A {close} is missing.', { open: last.label, close: OPENS[last.label] }));
    return at(Math.max(pos - 1, 0), pos, t('Something is still missing at the end'));
  }
  if (CLOSES.has(word)) {
    if (!last) return here(t('This {close} is one too many', { close: word }));
    if (OPENS[last.label] !== word) return here(t('A {close} is missing before this. The {open} of line {line} is still open.', { close: OPENS[last.label], open: last.label, line: lineAt(code, last.start).line }));
    const was = before(code, pos).trimEnd();
    if (/[\p{L}\p{N}_$)\]'"`]\??\.$/u.test(was)) return at(was.length + pos - before(code, pos).length - 1, was.length + pos - before(code, pos).length, t('Something is missing after this dot'));
    if (/(?:[=+\-*/<>&|?:!]|=>)$/.test(was)) return here(t('Something is missing before this {sign}', { sign: word }));
    return here(t("“{word}” isn't expected here", { word }));
  }
  const was = before(code, pos);
  if (/\b(?:const)\s+[\p{L}\p{N}_$]+\s*$/u.test(was)) return here(t('“const” needs a value at once: const name = … For one that comes later, write let.'));
  if (word === ';' && last && last.label !== '{') return here(t('A {close} is missing before this. The {open} of line {line} is still open.', { close: OPENS[last.label], open: last.label, line: lineAt(code, last.start).line }));
  if (word === 'else') return here(t('There is no “if” that this “else” belongs to. Is a } too many before it?'));
  if (word === '=' || word === '=>') return here(t("“{word}” isn't expected here", { word }));
  if (/^[\p{L}\p{N}_$'"`]/u.test(word) && /[\p{L}\p{N}_$'"`)\]}]\s*$/u.test(was)) return here(t('Something is missing before “{word}”: a comma, a sign such as +, or a bracket', { word: word.length > 24 ? `${word.slice(0, 24)}…` : word }));
  return here(t("“{word}” isn't expected here", { word }));
}

/** "async" before the function that this place is in. (Without a tree: the nearest one before it whose brackets are still open.) */
function asyncFix(code, pos) {
  const { open } = brackets(code, pos);
  for (const { label, start } of open.toReversed()) {
    if (label !== '{') continue;
    const head = /(?:\([^()]*\)|[\p{L}_$][\p{L}\p{N}_$]*)\s*=>\s*$|\bfunction\b[^{}]*$/u.exec(code.slice(0, start));
    if (!head) continue;
    return { label: t('Put “async” before it'), changes: [{ from: head.index, to: head.index, insert: 'async ' }] };
  }
  return undefined;
}

const known = new WeakMap(); // (one error is asked about more than once)
/**
 * What is wrong first: { from, to, line, column, text, fix? }, or null for code that can be read. line and column count from 1; fix: { label, changes } puts
 * it right.
 */
export function syntaxOf(code) {
  const { error } = parse(code);
  if (!error) return null;
  if (!known.has(error)) {
    const { from, to, text, fix } = explain(code, error);
    known.set(error, { from, to: Math.min(to, code.length), ...lineAt(code, from), text, ...(fix && { fix }) });
  }
  return known.get(error);
}
