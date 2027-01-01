// What the templates are written with: parts and blocks in few words, as the maker keeps them.
//   part('button', 'add', { text: 'Add' })                     parts('row', 'top', {}, [part(…), part(…)]) for those that hold others: the fourth is what is in it
//   blocks([on('when_pressed', { PART: 'add' }), …], […])      each list is a stack: what happens, one after the other. They come under each other on the page
//   on('say', { TEXT: words('Hello') })                        in capitals: a field of the block, or what is in one of its gaps: a block, or a list of blocks
import { arrange, made as on } from '../blocks/arrange.js';
import { kindOf, startProps } from '../model/catalogue.js';

export const part = (type, name, props = {}, parts = []) => ({ type, name, props: { ...startProps(type), ...props }, ...(kindOf(type).holds && { parts }) });

export { on };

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

/** The blocks of a screen, as Blockly saves them. */
export const blocks = (...stacks) => arrange(stacks);
/** What a screen does, made with these. */
export const does = (...stacks) => ({ use: 'blocks', blocks: blocks(...stacks), text: '' });
