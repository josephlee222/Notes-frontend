// What the templates are written with: parts and blocks in few words, as the maker keeps them.
//   part('button', 'add', { text: 'Add' })                     parts('row', 'top', {}, [part(…), part(…)]) for those that hold others: the fourth is what is in it
//   blocks([on('when_pressed', { PART: 'add' }), …], […])      each list is a stack: what happens, one after the other. They come under each other on the page
//   on('say', { TEXT: words('Hello') })                        in capitals: a field of the block, or what is in one of its gaps: a block, or a list of blocks
import { blockOf } from '../blocks/catalogue.js';
import { kindOf, startProps } from '../model/catalogue.js';

export const part = (type, name, props = {}, parts = []) => ({ type, name, props: { ...startProps(type), ...props }, ...(kindOf(type).holds && { parts }) });

/** A block; more: { extraState }, for those that grow. */
export function on(type, all = {}, more = {}) {
  const fields = Object.fromEntries(Object.entries(all).filter(([, v]) => typeof v !== 'object'));
  const gaps = Object.entries(all).filter(([, v]) => typeof v === 'object').map(([key, v]) => [key, { block: Array.isArray(v) ? under(v) : v }]);
  return { type, ...(Object.keys(fields).length && { fields }), ...more, ...(gaps.length && { inputs: Object.fromEntries(gaps) }) };
}
const under = ([first, ...rest]) => (rest.length ? { ...first, next: { block: under(rest) } } : first);

/** Words that people read, and a text that is the same in every language. */
export const words = (TEXT) => on('words', { TEXT });
export const text = (TEXT) => on('text', { TEXT });
export const number = (NUM) => on('number', { NUM });
export const yes = on('yes_no', { YES: 'true' });
export const no = on('yes_no', { YES: 'false' });
export const today = on('today');
export const item = on('name', { USE: 'item' });
export const named = (USE) => on('name', { USE });
export const data = (DATA) => on('data', { DATA });
export const is = (A, OP, B) => on('compare', { A, OP, B });
export const not = (A) => on('not', { A });

/** if this, then these; and else those. */
export const when = (test, then, otherwise) => on('if', { IF0: test, DO0: then, ...(otherwise && { ELSE: otherwise }) }, otherwise ? { extraState: { else: true } } : {});
/** if a then …, else if b then … */
export const oneOf = (...all) => on('if', Object.assign({}, ...all.map(([test, then], i) => ({ [`IF${i}`]: test, [`DO${i}`]: then }))), { extraState: { elseif: all.length - 1 } });
/** A new thing in a list of things: only the fields that are not as they always start. */
export const add = (DATA, fields) => on('add_thing', { DATA, ...Object.fromEntries(Object.entries(fields).map(([name, v]) => [`FIELD_${name}`, v])) }, { extraState: { fields: Object.keys(fields) } });
export const list = (...items) => on('list', Object.fromEntries(items.map((v, i) => [`ITEM${i}`, v])), { extraState: { items: items.length } });

// About how tall they are on the page.
const LINE = 50;
const ROOM = 28;
function heightOf(block) {
  const inside = Object.entries(block.inputs || {}).reduce((sum, [key, { block: one }]) => sum + (/^(?:DO|ELSE)/.test(key) ? heightOf(one) + ROOM : key.startsWith('FIELD_') ? 41 : 0), 0);
  const further = (blockOf(block.type)?.more || []).filter(([text]) => /\p{L}/u.test(text)).length; // (those with words: 'and with the answer %1')
  const lines = 1 + further + (block.extraState?.elseif || 0);
  return LINE * lines + inside + (block.next ? heightOf(block.next.block) : 0);
}
/** The blocks of a screen, as Blockly saves them. */
export function blocks(...stacks) {
  let n = 0;
  let y = 32;
  const withIds = (block) => ({
    ...block,
    id: `b${++n}`,
    ...(block.inputs && { inputs: Object.fromEntries(Object.entries(block.inputs).map(([key, { block: one }]) => [key, { block: withIds(one) }])) }),
    ...(block.next && { next: { block: withIds(block.next.block) } }),
  });
  const tops = stacks.map((stack) => {
    const top = { ...withIds(under(stack)), x: 32, y };
    y += heightOf(top) + 44;
    return top;
  });
  return { blocks: { languageVersion: 0, blocks: tops } };
}
/** What a screen does, made with these. */
export const does = (...stacks) => ({ use: 'blocks', blocks: blocks(...stacks), text: '' });
