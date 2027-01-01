// What is known about a value in code that is still being written: that data.books is a list of things with a title, and so `book` in
// data.books.filter((book) => …) has one. Only from the text before it, without a tree, because that is broken most of the time while someone types.
//
// A type: { is: 'data' | 'list' | 'text' | 'number' | 'yesno' | 'thing' | 'part' | 'kit' | 'language', … }
//   list: of (a type or undefined); thing: fields { name: { type, text } }, of: what it is; part: name; kit: key of index.members; language: name ('Math')
import { EVENTS, kindOf } from '../model/catalogue.js';
import { allParts, fieldsOf, listAround } from '../model/project.js';
import { MEMBERS } from './language.js';

const WORD = /[\p{L}\p{N}_$]/u;
const PAIRS = { ')': '(', ']': '[' };

/** The same code with spaces where there are comments, so that the full stop of a sentence isn't taken for the dot of what comes after it. */
export const withoutComments = (code) =>
  code.replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\[^])*`|\/\*[^]*?(?:\*\/|$)|\/\/[^\n]*/g, (all) => (all[0] === '/' ? all.replace(/[^\n]/g, ' ') : all));

/** Back over what is in these brackets and texts: the place of the one that opens, or -1. */
function opening(code, end) {
  let depth = 0;
  for (let i = end; i >= 0; i--) {
    const c = code[i];
    if (c === "'" || c === '"' || c === '`') {
      // (A text: to where it begins, on this line.)
      let at = i - 1;
      while (at >= 0 && (code[at] !== c || code[at - 1] === '\\') && code[at] !== '\n') at--;
      if (at < 0 || code[at] === '\n') return -1;
      i = at;
    } else if (c === ')' || c === ']' || c === '}') depth++;
    else if (c === '(' || c === '[' || c === '{') {
      if (--depth === 0) return i;
      if (depth < 0) return -1;
    }
  }
  return -1;
}
const back = (code, at) => {
  while (at > 0 && /\s/.test(code[at - 1])) at--;
  return at;
};

/**
 * The names and calls that end here: 'x = data.books.at(0)' -> { from, steps: [{ name: 'data' }, { name: 'books' }, { name: 'at', args: '0' }] }.
 * A step has name, or index (for […]), or group (for what is in brackets of its own); args for a call.
 */
export function chainBefore(code, end) {
  const steps = [];
  let at = back(code, end);
  for (;;) {
    let args;
    if (code[at - 1] === ')' || code[at - 1] === ']') {
      const from = opening(code, at - 1);
      if (from < 0) return null;
      const inner = code.slice(from + 1, at - 1);
      const before = back(code, from);
      if (code[at - 1] === ']') {
        if (!WORD.test(code[before - 1] || '') && !PAIRS[code[before - 1]]) return steps.length ? null : { from, steps: [{ list: inner }, ...steps] };
        steps.unshift({ index: inner });
        at = before;
        continue;
      }
      if (!WORD.test(code[before - 1] || '')) return { from, steps: [{ group: inner }, ...steps] };
      args = inner;
      at = before;
    }
    const wordEnd = at;
    while (at > 0 && WORD.test(code[at - 1])) at--;
    if (at === wordEnd) return null;
    steps.unshift({ name: code.slice(at, wordEnd), ...(args != null && { args }) });
    const dot = back(code, at);
    if (code[dot - 1] !== '.' || code[dot - 2] === '.') return { from: at, steps };
    at = back(code, code[dot - 2] === '?' ? dot - 2 : dot - 1);
  }
}

const FIELD_KINDS = { number: { is: 'number' }, text: { is: 'text' }, date: { is: 'text' }, yesno: { is: 'yesno' }, list: { is: 'list' } };
/** What tells the code for it the thing in a list first. (when.edited tells the value first.) */
const ITEM_FIRST = Object.keys(EVENTS).filter((event) => event !== 'edited').join('|');
const SAME = /^(?:filter|slice|sort|toSorted|reverse|toReversed|concat|splice|toSpliced)$/;
const ONE = /^(?:at|find|findLast|pop|shift)$/;
const LISTS = /^(?:where|sorted|shuffle|lastOf)$/;
const ONES = /^(?:first|last|pick|find)$/;

/** What the guide says that comes back, as a type. */
function fromGuide({ type = '', fields } = {}, index) {
  const note = () => ({ is: 'thing', of: 'note', fields: fieldList(index?.entries.get('a-note')?.fields) });
  if (type === 'a note') return note();
  if (type === 'list of notes') return { is: 'list', of: note() };
  if (/^list/.test(type)) return { is: 'list', of: /texts/.test(type) ? { is: 'text' } : fields && { is: 'thing', fields: fieldList(fields) } };
  if (fields) return { is: 'thing', fields: fieldList(fields) };
  return { text: { is: 'text' }, number: { is: 'number' }, 'yes or no': { is: 'yesno' }, day: { is: 'text' }, time: { is: 'text' } }[type];
}
const fieldList = (fields = []) => Object.fromEntries(fields.filter(({ name }) => /^[\w$]+$/.test(name)).map((f) => [f.name, f]));

/** world: { project, name, index }. Gives typeAt(code, end): the type of what ends there, or undefined. */
export function makeTypes({ project, index }) {
  /** A thing in this list of the data. */
  const recordOf = (list) => {
    const fields = fieldsOf(project, list);
    return fields ? { is: 'thing', of: list, fields: Object.fromEntries(Object.entries(fields).map(([name, f]) => [name, { name, kind: f.kind }])) } : undefined;
  };
  const dataType = (name) => {
    const kind = project.data[name]?.kind;
    return kind === 'records' ? { is: 'list', of: recordOf(name), data: name } : kind && { ...FIELD_KINDS[kind], data: name };
  };
  const fieldType = (field) => (field ? (field.kind ? FIELD_KINDS[field.kind] : fromGuide(field, index)) : undefined);

  function typeAt(code, end, depth = 0) {
    if (depth > 8) return undefined;
    const chain = chainBefore(code, end);
    if (!chain) return undefined;
    const [root, ...steps] = chain.steps;
    let type = typeOfRoot(code, root, chain.from, depth);
    for (const step of steps) {
      if (!type) return undefined;
      type = next(type, step);
    }
    return type;
  }
  const typeOf = (text, code, from, depth) => {
    // (What is written before it is needed to know its names.)
    const plain = text.trimEnd().replace(/;$/, '');
    const start = plain.length - plain.trimStart().length;
    return typeAt(code.slice(0, from) + ' '.repeat(start) + plain.trimStart().replace(/^await\s/, (all) => ' '.repeat(all.length)), from + plain.length, depth + 1);
  };

  function typeOfRoot(code, { name, args, group, list }, from, depth) {
    if (group != null) return typeOf(group, code, from, depth);
    if (list != null) return { is: 'list' };
    if (args == null) {
      const own = localType(code, name, from, depth);
      if (own) return own === true ? undefined : own;
      if (name === 'data') return { is: 'data' };
      if (index?.members.has(name)) return { is: 'kit', name };
      if (MEMBERS[name]) return { is: 'language', name };
      return undefined;
    }
    if (name === 'part') return { is: 'part', name: /^\s*(['"`])(.*)\1\s*$/.exec(args)?.[2] };
    if (LISTS.test(name) || ONES.test(name)) {
      const from0 = typeOf(firstOf(args), code, from, depth);
      return LISTS.test(name) ? from0 : from0?.of;
    }
    return fromGuide(index?.entries.get(name)?.gives, index);
  }

  function next(type, { name, args, index: at }) {
    if (at != null) return type.is === 'list' ? type.of : undefined;
    if (type.is === 'data') return dataType(name);
    if (type.is === 'thing') return fieldType(type.fields[name]);
    if (type.is === 'kit') return fromGuide(index.entries.get(`${type.name}.${name}`)?.gives, index);
    if (type.is === 'list') {
      if (name === 'length') return { is: 'number' };
      if (args == null) return undefined;
      if (SAME.test(name)) return { is: 'list', of: type.of };
      if (ONE.test(name)) return type.of;
      if (name === 'join') return { is: 'text' };
      return name === 'map' ? { is: 'list' } : undefined;
    }
    if (type.is === 'text') return name === 'split' ? { is: 'list', of: { is: 'text' } } : name === 'length' ? { is: 'number' } : args != null && !/^(?:includes|startsWith|endsWith|indexOf)$/.test(name) ? { is: 'text' } : undefined;
    return undefined;
  }

  /** What a name that the file makes itself stands for. true: it is made here, and nobody knows what it is. */
  function localType(code, name, from, depth) {
    const before = code.slice(Math.max(0, from - 20_000), from);
    const shift = from - before.length;
    const word = name.replace(/\$/g, '\\$');
    const near = (pattern) => [...before.matchAll(new RegExp(pattern, 'gu'))].at(-1);
    const found = [
      [near(`\\bfor\\s*(?:await\\s*)?\\(\\s*(?:const|let|var)\\s+${word}\\s+of\\s+([^\\n]*?)\\)\\s*(?:\\{|[^\\n.;)])`), (m) => typeOf(m[1], code, shift + m.index + m[0].indexOf(m[1], m[0].indexOf(' of ')), depth)?.of],
      [near(`\\b(?:const|let|var)\\s+${word}\\s*=\\s*([^;\\n]+)`), (m) => typeOf(m[1], code, shift + m.index + m[0].length - m[1].length, depth)],
      [near(`\\.\\s*(map|filter|find|findLast|findIndex|forEach|some|every|flatMap|sort|toSorted)\\s*\\(\\s*(?:async\\s*)?\\(?\\s*(?:[\\p{L}\\p{N}_$]+\\s*,\\s*)?${word}\\s*(?:,[^()]*)?\\)?\\s*=>`), (m) => typeAt(code, shift + m.index, depth + 1)?.of],
      [near(`\\bwhen\\s*\\.\\s*(?:${ITEM_FIRST})\\s*\\(\\s*(['"])([^'"]*)\\1\\s*,\\s*(?:async\\s*)?\\(?\\s*${word}\\b`), (m) => inList(m[2])],
      [near(`\\bwhen\\s*\\.\\s*edited\\s*\\(\\s*(['"])([^'"]*)\\1\\s*,\\s*(?:async\\s*)?\\(\\s*[\\p{L}\\p{N}_$]+\\s*,\\s*${word}\\b`), (m) => inList(m[2])],
      [near(`\\bwhen\\s*\\.\\s*noteChange\\s*\\(\\s*(?:async\\s*)?\\(?\\s*${word}\\b|\\bnotes\\s*\\.\\s*change\\s*\\([^()]*(?:\\([^()]*\\))?,\\s*\\(?\\s*${word}\\b`), () => fromGuide({ type: 'a note' }, index)],
      [near(`\\(\\s*(?:[^()]*,\\s*)?${word}\\s*(?:,[^()]*)?\\)\\s*(?:=>|\\{)|\\b${word}\\s*=>|\\b(?:function|class|const|let|var)\\s+${word}\\b`), () => true],
    ].filter(([m]) => m);
    // The one that is nearest counts; of two at one place the one that says more.
    found.sort(([a], [b]) => b.index + b[0].length - (a.index + a[0].length));
    for (const [m, type] of found) {
      const is = type(m);
      if (is && is !== true) return is;
    }
    return found.length ? true : undefined;
  }
  const inList = (part) => {
    const list = listAround(project, part) || Object.values(project.screens).flatMap((s) => allParts(s.parts)).find((p) => p.name === part && kindOf(p.type)?.repeats);
    if (list) return recordOf(list.props.items);
    const own = Object.values(project.screens).flatMap((s) => allParts(s.parts)).find((p) => p.name === part);
    return own?.type === 'notes' ? fromGuide({ type: 'a note' }, index) : undefined;
  };
  return typeAt;
}

/** The first of what is passed: '{ a, b }, c' -> '{ a, b }'. */
function firstOf(args) {
  let depth = 0;
  for (let i = 0; i < args.length; i++) {
    if ('([{'.includes(args[i])) depth++;
    else if (')]}'.includes(args[i])) depth--;
    else if (args[i] === ',' && !depth) return args.slice(0, i);
  }
  return args;
}

/**
 * The call that this place is in, when it is at a key of an object there: notes.create({ title, | -> { callee: 'notes.create', chain, place: 0, keys: ['title'] }.
 * place: which of the things that are passed; keys: those that are there.
 */
export function objectAt(code, pos) {
  let depth = 0;
  let open = -1;
  let commas = 0;
  for (let i = pos - 1; i >= 0 && i > pos - 4000; i--) {
    const c = code[i];
    if (c === "'" || c === '"' || c === '`') {
      let at = i - 1;
      while (at >= 0 && (code[at] !== c || code[at - 1] === '\\') && code[at] !== '\n') at--;
      if (at < 0 || code[at] === '\n') return null;
      i = at;
    } else if (')]}'.includes(c)) depth++;
    else if ('([{'.includes(c)) {
      if (depth) depth--;
      else if (open < 0) {
        if (c !== '{') return null;
        open = i;
        commas = 0;
      } else {
        if (c !== '(') return null;
        const chain = chainBefore(code, i);
        if (!chain) return null;
        const inner = code.slice(open + 1, pos);
        const flat = inner.replace(/\([^()]*\)|\[[^\][]*\]|\{[^{}]*\}|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, '_');
        if (/:[^,]*$/.test(flat)) return null; // (a value, not a key)
        return { chain: chain.steps, callee: chain.steps.map((s) => s.name).join('.'), end: i, place: commas, keys: [...flat.matchAll(/(?:^|,)\s*([\p{L}_$][\p{L}\p{N}_$]*)\s*(?=[,:])/gu)].map((m) => m[1]) };
      }
    } else if (c === ',' && !depth) commas++;
    else if (c === ';' && !depth && open >= 0) return null;
  }
  return null;
}
