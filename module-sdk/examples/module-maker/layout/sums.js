// What is known about a sum while it is written: which names there are, what could come next, what is wrong, and what it comes to now. No React in here.
import { t } from 'notes-kit';
import { compile, fillIn, holes, namesIn, tokens } from '../made/expr.js';
import { show } from '../made/texts.js';
import { fieldsOf, listAround, placeOfScreen, screenOfPart } from '../model/project.js';
import { FUNCTION_HELP, SIGNS } from './functionHelp.js';
import { blankOf, givenTo, sampleNote, samplesOf } from './samples.js';

const NOTE_FIELDS = { title: 'text', content: 'text', tags: 'list', pinned: 'yesno' };

/**
 * The names that a sum may use at a part: [{ name, kind, from: 'item' | 'data' | 'given' | 'note' }], the nearest first. around: the name of the part; items: the sum
 * of a list whose things count, too (a list's own "only those that").
 */
export function namesAt(project, { around, items, screen: where } = {}) {
  const out = [];
  const add = (name, kind, from) => out.some((n) => n.name === name) || out.push({ name, kind, from });
  const list = items ?? (around ? listAround(project, around)?.props.items : null);
  if (list != null || (around && listAround(project, around))) {
    const fields = fieldsOf(project, list);
    for (const [name, { kind }] of Object.entries(fields || {})) add(name, kind, 'item');
    if (!fields) add('item', 'text', 'item');
    add('index', 'number', 'item');
    for (const [name, { kind }] of Object.entries(fields || {})) out.push({ name: `item.${name}`, kind, from: 'path' });
  }
  // (A screen that was opened for a thing is about that thing: its fields come before the other data.)
  const screen = where ?? (around && screenOfPart(project, around));
  if (screen) for (const [name, { kind }] of Object.entries(givenTo(project, screen)?.fields || {})) add(`given.${name}`, kind, 'given');
  for (const [name, { kind }] of Object.entries(project.data)) add(name, kind, 'data');
  if (screen) {
    if (['panel', 'action'].includes(placeOfScreen(project, screen))) for (const [name, kind] of Object.entries(NOTE_FIELDS)) add(`note.${name}`, kind, 'note');
  }
  return out;
}

const WORD = /[\p{L}_$][\p{L}\p{N}_$.]*$/u;
const REST = /^[\p{L}\p{N}_$.]*/u;
/** Where in a text with sums the cursor is: the start and the end of what stands in the {…}, or null. */
export function holeAt(text, caret) {
  const before = text.slice(0, caret);
  const open = before.replace(/\{\{/g, '  ').lastIndexOf('{');
  if (open < 0 || before.indexOf('}', open) >= 0) return null;
  const close = text.indexOf('}', caret);
  const next = text.indexOf('{', caret);
  const closed = close >= 0 && (next < 0 || close < next);
  return { from: open + 1, to: closed ? close : caret, closed };
}
const COMPARING = ['=', '==', '!=', '<', '<=', '>', '>=', 'contains'];
const FITS = { list: (kind) => kind === 'list' || kind === 'records', yes: (kind) => kind === 'yesno' };

/**
 * What could stand at the cursor: { from, to, word, items } or null. items: [{ text, kind: 'name' | 'function' | 'sign', … }] with what namesAt() and functionHelp.js say. What was
 * begun already narrows it. mode: 'sum', 'yes', 'list', or 'text' (then only in {…}). asked: somebody wants to know; otherwise nothing is said right after a value, which may be all.
 */
export function completionsAt(text, caret, { mode = 'sum', names, asked = false }) {
  const hole = mode === 'text' ? holeAt(text, caret) : { from: 0, to: text.length };
  if (!hole) return null;
  const before = text.slice(hole.from, caret);
  if (isInQuotes(before)) return null;
  const word = WORD.exec(before)?.[0] || '';
  const [from, to] = [caret - word.length, Math.min(caret + REST.exec(text.slice(caret))[0].length, hole.to)];
  const done = tokens(before.slice(0, before.length - word.length)) || [];
  const last = done.at(-1);
  const isValue = last && (last.kind !== 'sign' ? !(last.kind === 'name' && ['and', 'or', 'not', 'contains'].includes(last.text)) : [')', ']'].includes(last.text));
  const fits = FITS[mode] || (() => false);
  const small = word.toLowerCase();
  const begins = (name) => name.toLowerCase().startsWith(small);
  if (isValue) {
    if (!word && !asked && !/\s$/.test(before)) return null;
    // (What was compared already goes on with another question at most.)
    const since = done.findLastIndex(({ text: sign }) => ['and', 'or', '(', ','].includes(sign));
    const compared = done.slice(since + 1).some(({ text: sign }) => COMPARING.includes(sign));
    const signs = SIGNS.filter((s) => s.text.startsWith(small) && (compared ? ['and', 'or'].includes(s.text) : mode !== 'yes' || done.length > 1 || !['+', '-', '*', '/'].includes(s.text)));
    return signs.length ? { from, to, word, items: signs.map((s) => ({ kind: 'sign', ...s })) } : null;
  }
  const shown = names.filter((n) => (word ? n.name.toLowerCase().includes(small) : mode !== 'list' || done.length || fits(n.kind)) && (n.from !== 'path' || small.includes('.')));
  const found = [
    ...order(shown, [(n) => begins(n.name), (n) => !done.length && fits(n.kind)]).map((n) => ({ kind: 'name', text: n.name, of: n.kind, from: n.from })),
    ...(small.includes('.') ? [] : order(FUNCTION_HELP.filter((f) => !word || begins(f.name)), [(f) => !done.length && fits(f.gives)]).map((f) => ({ kind: 'function', text: f.name, call: f.call, about: f.about }))),
  ];
  if (!found.length || (found.length === 1 && found[0].text === word)) return null;
  return { from, to, word, items: found };
}
/** Those first for which the first test says yes, then the second. What is the same stays in its order. */
const order = (list, tests) => list.map((it) => [it, tests.reduce((n, test) => n * 2 + (test(it) ? 1 : 0), 0)]).sort(([, a], [, b]) => b - a).map(([it]) => it);
function isInQuotes(text) {
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    if (quote && text[i] === '\\') i++;
    else if (quote ? text[i] === quote : /['"]/.test(text[i])) quote = quote ? '' : text[i];
  }
  return !!quote;
}
/** The text with one of these put in: { text, caret }. */
export function complete(text, { from, to }, item, mode = 'sum') {
  const after = text.slice(to);
  const needsSpace = item.kind === 'sign' && from > 0 && !/\s$/.test(text.slice(0, from));
  const put = item.kind === 'function' ? `${item.text}(${/^\s*\(/.test(after) ? '' : ')'}` : item.kind === 'sign' ? `${needsSpace ? ' ' : ''}${item.text} ` : item.text;
  const within = item.kind === 'function' && !/\(\)$/.test(item.call) ? 1 : 0;
  const open = mode === 'text' && !holeAt(text, from)?.closed;
  return { text: `${text.slice(0, from)}${put}${open ? '}' : ''}${after}`, caret: from + put.length - within + (open && !within && item.kind === 'name' ? 1 : 0) };
}
/** Put a name into a text or a sum where the cursor is, from a button: { text, caret }. */
export function insertName(text, caret, name, mode) {
  const at = mode === 'text' ? holeAt(text, caret) : { from: 0 };
  const put = at ? name : `{${name}}`;
  const space = mode !== 'text' && caret > 0 && /[\p{L}\p{N}_$)\]'"]$/u.test(text.slice(0, caret)) ? ' ' : '';
  return { text: `${text.slice(0, caret)}${space}${put}${text.slice(caret)}`, caret: caret + space.length + put.length };
}

// ---- What is wrong, in plain words: [text for t(), its values], or null ----

const NO_DATA = 'There is no data called {a}';
const ERRORS = [
  [/^There is nothing here$/, 'There is nothing in the {…} yet', []],
  [/^A sign here is not known$/, 'There is a sign in it that has no meaning here', []],
  [/^"(.+)" is missing before "(.+)"$/, 'Before {b} something is missing: {a}', ['a', 'b']],
  [/^","( )is missing at the end$/, 'At the end something is missing: {a}', ['a']], // (see plainly)
  [/^"(.+)" is missing at the end$/, 'At the end something is missing: {a}', ['a']],
  [/^A name is missing after "\."$/, 'A name is missing after the point', []],
  [/^It ends too early$/, "It isn't finished yet", []],
  [/^"(.+)" can't stand here$/, "{a} can't stand here", ['a']],
  [/^There is no (.+)\(\)$/, 'There is no function called {a}', ['a']],
];
function plainly(error) {
  for (const [pattern, text, keys] of ERRORS) {
    const m = pattern.exec(error);
    if (m) return [text, Object.fromEntries(keys.map((key, i) => [key, t('“{words}”', { words: m[i + 1].trim() || ')' })]))]; // (after what is given to a function there may be more, or its end: that is what people forget)
  }
  return [error, {}];
}
function knownIn(names) {
  const known = new Set(names.flatMap((n) => [n.name, n.name.split('.')[0]]).concat('item', 'index', 'given', 'note', 'screen'));
  if (!names.some((n) => n.from === 'item')) ['item', 'index'].forEach((name) => known.delete(name));
  return known;
}
/** The first name that stands for nothing and could be made, or undefined. (Not in a list: there it may be a field of its things that is meant.) */
export function missingIn(text, { mode = 'sum', names }) {
  if (names.some((n) => n.from === 'item')) return undefined;
  const known = knownIn(names);
  return (mode === 'text' ? holes(text) : [text]).flatMap((sum) => (compile(sum).error ? [] : namesIn(sum))).find((name) => !known.has(name) && !['item', 'index'].includes(name));
}
/** What is wrong with a sum, or with one of those in a text. Nothing written is fine. */
export function wrongIn(text, { mode = 'sum', names }) {
  const known = knownIn(names);
  for (const sum of mode === 'text' ? holes(text) : text.trim() ? [text] : []) {
    const { error } = compile(sum);
    if (error) return plainly(error);
    const strange = namesIn(sum).find((name) => !known.has(name));
    if (strange) return [NO_DATA, { a: t('“{words}”', { words: strange }) }];
  }
  return null;
}

// ---- What it comes to now, with the data as it is at first ----

/** A function that gives the value of a name, for compile().run(). */
export function valuesAt(project, { around, items, screen: where } = {}) {
  const list = items ?? (around ? listAround(project, around)?.props.items : null);
  const item = list != null || (around && listAround(project, around)) ? firstOf(project, list) : undefined;
  const screen = where ?? (around && screenOfPart(project, around));
  return (name) => {
    if (item !== undefined) {
      if (item && typeof item === 'object' && Object.hasOwn(item, name)) return item[name];
      if (name === 'item') return item;
      if (name === 'index') return 0;
    }
    if (Object.hasOwn(project.data, name)) return project.data[name].start ?? blankOf(project.data[name].kind);
    if (name === 'given' && screen) return givenTo(project, screen)?.sample;
    if (name === 'note') return sampleNote();
    return name === 'screen' ? screen : undefined;
  };
}
const firstOf = (project, items) => {
  const { run, error } = compile(items || "''");
  const list = error ? null : run((name) => project.data[name]?.start);
  return Array.isArray(list) && list.length ? list[0] : samplesOf(project, items)[0];
};
/** What people see of it now, or '' when there is nothing to say: "5 of 8 glasses", "5", "7 things" as { count }. */
export function valueNow(text, mode, get) {
  if (mode === 'text') return holes(text).length && !holes(text).some((h) => compile(h).error) ? fillIn(text, get, show) : '';
  if (!text.trim() || compile(text).error) return '';
  const value = compile(text).run(get);
  if (Array.isArray(value) && mode === 'list') return { count: value.length };
  if (mode === 'yes') return { yes: Array.isArray(value) ? value.length > 0 : !!value };
  return show(value);
}

// ---- A sum in words ----

const [YES, NO] = ['{a} is yes or has something in it', '{a} is no or empty'];
const COMPARE = { '<': '{a} is less than {b}', '<=': '{a} is at most {b}', '>': '{a} is more than {b}', '>=': '{a} is at least {b}', '=': '{a} is {b}', '!=': "{a} isn't {b}", contains: '{a} has {b} in it' };
/** "glasses < goal" as [text for t(), its values]; null when it is too much for that. */
export function inWords(source) {
  const all = tokens(String(source ?? '')) || [];
  if (!all.length || compile(source).error || all.some((token) => token.kind === 'name' && ['and', 'or'].includes(token.text)) || all.some((token) => token.kind === 'sign' && ['?', '&&', '||'].includes(token.text))) return null;
  const signs = all.filter((token) => token.kind !== 'text' && COMPARE[token.text]);
  if (signs.length === 1 && depthAt(all, signs[0]) === 0 && all[0].text !== 'not') return [COMPARE[signs[0].text], { a: source.slice(0, signs[0].at).trim(), b: source.slice(signs[0].end).trim() }];
  if (signs.length) return null;
  const isNot = all[0].kind !== 'text' && ['not', '!'].includes(all[0].text);
  const rest = source.slice(isNot ? all[0].end : 0).trim();
  return [isNot ? NO : YES, { a: rest }];
}
const depthAt = (all, sign) => all.slice(0, all.indexOf(sign)).reduce((n, { kind, text }) => n + (kind === 'sign' ? (['(', '['].includes(text) ? 1 : [')', ']'].includes(text) ? -1 : 0) : 0), 0);

/** Every text that wrongIn() and inWords() give for t(), for the translations. */
export const sumWords = () => [NO_DATA, ...ERRORS.map(([, text]) => text), ...Object.values(COMPARE), YES, NO];
