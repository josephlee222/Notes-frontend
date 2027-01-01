// Blocks that weren't put together by hand, those of the templates and those made from code, the way the editor keeps them: one stack under the other, each block with an id of
// its own, and under what was put into a gap still what stands there without it.
import { mapBlocks } from '../model/project.js';
import { blockOf } from './catalogue.js';
import { newBlock } from './toolbox.js';

// About how tall they are on the page, and how far apart they stand.
const LINE = 50;
const ROOM = 28;
const APART = 44;
const LEFT = 32;
export function heightOf(block) {
  const inside = Object.entries(block.inputs || {}).reduce((sum, [key, { block: one }]) => sum + (/^(?:DO|ELSE)/.test(key) ? heightOf(one) + ROOM : key.startsWith('FIELD_') ? 41 : 0), 0);
  const further = (blockOf(block.type)?.more || []).filter(([text]) => /\p{L}/u.test(text)).length; // (those with words: 'and with the answer %1')
  const lines = 1 + further + (block.extraState?.elseif || 0);
  return LINE * lines + inside + (block.next ? heightOf(block.next.block) : 0);
}
/** A block: what is in `all` is a field of it, or what is in one of its gaps: a block, or a list of blocks. more: { extraState }, for those that grow. */
export function made(type, all = {}, more = {}) {
  const fields = Object.fromEntries(Object.entries(all).filter(([, v]) => typeof v !== 'object'));
  const gaps = Object.entries(all).filter(([, v]) => typeof v === 'object').map(([key, v]) => [key, { block: Array.isArray(v) ? under(v) : v }]);
  return { type, ...(Object.keys(fields).length && { fields }), ...more, ...(gaps.length && { inputs: Object.fromEntries(gaps) }) };
}
/** Blocks that follow each other, as one with the others under it. */
export const under = ([first, ...rest]) => (rest.length ? { ...first, next: { block: under(rest) } } : first);

/** The blocks of a file, as Blockly saves them. stacks: lists of blocks, each what happens one after the other. */
export function arrange(stacks) {
  let y = LEFT;
  const tops = stacks.map((stack) => {
    const top = { ...under(stack), x: LEFT, y };
    y += heightOf(top) + APART;
    return top;
  });
  return withIds({ blocks: { languageVersion: 0, blocks: tops } });
}
/** Each block with an id of its own. */
function withIds(saved) {
  let count = 0;
  return mapBlocks(saved, (block) => ({ ...block, id: `b${++count}` }));
}

const WRITTEN = new Set(['number', 'text', 'words', 'yes_no', 'day', 'today']);
/** A block the way it comes out of the drawer: what is only written in a gap is no block to take out. at: { project, name }, where it is. */
function asTaken(block, at) {
  const gaps = newBlock(block.type, at, { fields: block.fields, extraState: block.extraState }).inputs || {};
  const given = Object.entries(block.inputs || {}).map(([key, input]) => {
    const { shadow } = gaps[key] || {};
    const put = input.block;
    return [key, !shadow || !put ? input : WRITTEN.has(put.type) && shadow.type === put.type ? { shadow: put } : { shadow, block: put }];
  });
  const inputs = { ...gaps, ...Object.fromEntries(given) };
  return Object.keys(inputs).length ? { ...block, inputs } : block;
}
/** All of them like that. */
export const asFromDrawer = (saved, at) => withIds(mapBlocks(saved, (block) => asTaken(block, at)));
