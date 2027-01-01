// What the screens do, seen from outside: where names stand in their blocks and in their code, and how they become others.
import { inHoles, renameIn, renameInText } from '../made/expr.js';
import { EVENTS } from './catalogue.js';
import { quote } from './print.js';

/**
 * Go through all blocks of a workspace as Blockly saves it: fn(block, known) gives the same one or a changed one. about(block, input, known) says what is known in what is put into
 * that input (without one: in all that hangs on a block that stands alone), as itemIn does.
 */
export function mapBlocks(saved, fn, about = () => undefined) {
  const go = (block, known) => {
    const now = fn(block, known);
    const put = (inner, key) => go(inner, about(block, key, known));
    const inputs = now.inputs && Object.fromEntries(Object.entries(now.inputs).map(([key, { block: inner, shadow }]) => [key, { ...(shadow && { shadow: put(shadow, key) }), ...(inner && { block: put(inner, key) }) }]));
    return { ...now, ...(inputs && { inputs }), ...(now.next && { next: { ...now.next, block: go(now.next.block, known) } }) };
  };
  return saved?.blocks?.blocks ? { ...saved, blocks: { ...saved.blocks, blocks: saved.blocks.blocks.map((top) => go(top, about(top))) } } : saved;
}
/** The data that a list comes from, through "… sorted by" and the like. */
function dataIn(input) {
  for (let block = input?.block || input?.shadow; block; block = block.inputs?.LIST?.block || block.inputs?.LIST?.shadow) if (block.type === 'data') return block.fields?.DATA;
  return '';
}
/** For mapBlocks: the list that "item" is a thing of, where there is one. lists: as listsOfParts gives them. */
export const itemIn = (lists) => (block, input, known) => {
  if (input === undefined) return lists.get(block.fields?.PART) ?? '';
  return block.type === 'for_each' && input === 'DO' && block.fields?.VAR === 'item' ? dataIn(block.inputs.LIST) : known;
};

const WORD = '[\\p{L}\\p{N}_$]';
/** Before a name that stands for itself: not my.data, but ...data. */
export const ALONE = `(?<!${WORD}|(?<!\\.\\.)\\.)`;
/** Texts and comments in code. (None begins with \", nor is there a /* in a comment: looked for the end of each, thousands of those would take forever.) */
export const QUOTED = /(?<!\\)(?:'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)|\/\*(?:(?!\/\*)[\s\S])*?\*\/|\/\/[^\n]*/g;
// What goes along with a text: t('{a} of {b}', { b: 2 }), tn(n, '{n} book', '{n} books of {a}', { a })
const GIVEN = /^\s*(?:,\s*(?:'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")\s*)?,\s*\{([^{}]*)/;
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whether a value of this name goes along with a text. after: the code that follows it. */
export const gives = (after, name) => new RegExp(`${ALONE}${escape(name)}\\s*(?:[,:]|$)`, 'u').test(GIVEN.exec(after)?.[1] ?? '');
const NONE = { lists: new Map(), isField: () => false, kept: new Set() };

/**
 * In what a screen does, a name becomes another: field 'PART', 'SCREEN' or 'DATA'. isField(list): whether the things of this list (of any, without one) have a field of that name.
 * Where there is an "item" of such a list it is meant, so the words there stay; they are put into `kept`.
 */
export function renameInLogic(logic, field, from, to, more = NONE) {
  const words = (value, change, item) => {
    if (!more.isField(item ?? '')) return change(value, from, to);
    more.kept.add(value);
    return value;
  };
  const change = (block, item) => {
    const fields = Object.entries(block.fields || {}).map(([key, value]) => {
      if (key === field && value === from) return [key, to];
      // (Words with sums in them, and sums.)
      if (field === 'DATA' && (key === 'TEXT' || key === 'ONE')) return [key, words(value, renameInText, item)];
      return field === 'DATA' && key === 'SUM' ? [key, words(value, renameIn, item)] : [key, value];
    });
    return block.fields ? { ...block, fields: Object.fromEntries(fields) } : block;
  };
  return { ...logic, blocks: mapBlocks(logic.blocks, change, itemIn(more.lists)), text: renameInCode(logic.text, field, from, to, more) };
}
export function renameInCode(code, field, from, to, more = NONE) {
  const name = escape(from);
  const quoted = (before) => new RegExp(`(${before}\\s*\\(\\s*)(['"])${name}\\2`, 'gu');
  if (field === 'PART') return code.replace(quoted(`\\b(?:part|when\\.(?:${Object.keys(EVENTS).join('|')}))`), `$1$2${to}$2`);
  if (field === 'SCREEN') return code.replace(quoted('\\b(?:go|when\\.opens)'), `$1$2${to}$2`);
  return inTexts(code, (text, after) => {
    if (!gives(after, from) && !(gives(after, 'item') && more.isField())) return renameInText(text, from, to);
    more.kept.add(text);
    return text;
  })
    .replace(new RegExp(`(${ALONE}data\\s*\\??\\.\\s*)${name}(?!${WORD})`, 'gu'), `$1${to}`)
    .replace(new RegExp(`(${ALONE}data\\s*(?:\\?\\.\\s*)?\\[\\s*)(['"])${name}\\2`, 'gu'), `$1$2${to}$2`)
    .replace(new RegExp(`\\{([^{}]*)(\\}\\s*=\\s*data)(?!${WORD}|\\s*[.?[(])`, 'gu'), (_, names, rest) => `{${names.split(',').map((one) => taken(one, name, from, to)).join(',')}${rest}`)
    .replace(quoted('\\b(?:reset|when\\.changes)'), `$1$2${to}$2`);
}
/** One of the names in const { glasses, goal: most } = data. The rest of the code goes on with the name that it had. */
const taken = (one, name, from, to) => one.replace(new RegExp(`^(\\s*)${name}(?=\\s*(:|=|$))`, 'u'), (_, space, sign) => `${space}${to}${sign === ':' ? '' : `: ${from}`}`);
/** Code with fn(text, the code after it) in place of each text in quotes that has {…} in it. */
const inTexts = (code, fn) =>
  code.replace(QUOTED, (all, at) => (/^['"].*\{/.test(all) ? all[0] + fn(all.slice(1, -1), code.slice(at + all.length, at + all.length + 500)) + all[0] : all));

// What stands before and behind a text that is a value: state = 'Done', where(tasks, 'state', 'Done'), { state: 'Done' }, ['To do', 'Done'], case 'Done', => 'Done', all.includes('Done'). Not what is only shown, nor the
// name of a part or a field.
const BEFORE_VALUE = /(?:[=?]|=>|\|\||&&|(?<![\p{L}\p{N}_$.])(?:case|return)|\.(?:push|unshift|includes|indexOf)\s*\(|(?<!\b(?:ok|text|label|hint)\s*):|(?<![\p{L}\p{N}_$)\].]\s*)\[|['"]\s*,)\s*$/u;
const BEHIND_VALUE = /^\s*!?=/;
/** Code, or a sum, with other values in it: change(text) gives what one becomes, or the same. */
export function valuesInCode(code, change) {
  return String(code ?? '').replace(QUOTED, (all, at) => {
    if (all[0] === '/') return all;
    if (all[0] === '`') return all.replace(/\$\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, inner) => `\${${valuesInCode(inner, change)}}`);
    if (!BEFORE_VALUE.test(code.slice(Math.max(at - 60, 0), at)) && !BEHIND_VALUE.test(code.slice(at + all.length, at + all.length + 20))) return all;
    const text = all.slice(1, -1).replace(/\\(.)/g, '$1');
    const now = change(text);
    return now === text ? all : quote(now);
  });
}
/** The same for what a screen does. In blocks it is the text that is the same in every language. */
export function valuesInLogic(logic, change) {
  const inSum = (sum) => valuesInCode(sum, change);
  const inFields = ({ type, fields }) =>
    Object.fromEntries(Object.entries(fields).map(([key, value]) => {
      if (typeof value !== 'string') return [key, value];
      if (key === 'SUM' || key === 'CODE') return [key, inSum(value)];
      return [key, key === 'TEXT' || key === 'ONE' ? inHoles(type === 'text' ? change(value) : value, inSum) : value];
    }));
  return { ...logic, blocks: mapBlocks(logic.blocks, (block) => (block.fields ? { ...block, fields: inFields(block) } : block)), text: inSum(logic.text) };
}
/** Whether code still has this text: as a name in { Done: 1 }, say, or only to be shown. */
export const isInCode = (code, text) => new RegExp(`(?<!${WORD})${escape(text)}(?!${WORD})`, 'u').test(code);
