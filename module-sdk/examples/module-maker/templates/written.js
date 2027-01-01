// A template is written once, in English (with the helpers of make.js), and has its words in the other languages with it. Here it becomes what a person gets.
//   export default function counter() { return { project, comments } }      in a file of its own; comments: the words of the comments on its blocks and in its code, if there are any
//   inWords(['Add one', '1つ追加', '加一', '加一'], …)                       the texts in English, Japanese, Simplified and Traditional Chinese (as in Taiwan)
import { newBlock } from '../blocks/toolbox.js';
import { LANGUAGES, mapBlocks, tidy } from '../model/project.js';
import { OUTLINES } from './outlines.js';
import { turnTo } from './turn.js';

export const inWords = (...rows) => Object.fromEntries(LANGUAGES.slice(1).map((l, i) => [l, Object.fromEntries(rows.map((row) => [row[0], row[i + 1]]))]));
export const icon = (name) => ({ name, d: OUTLINES[name] });
/** A block with something to read about it. */
export const note = (text, block) => ({ ...block, icons: { comment: { text, pinned: false, height: 80, width: 160 } } });

const WRITTEN = new Set(['number', 'text', 'words', 'yes_no', 'day', 'today']);
/** A block the way it comes out of the drawer: under what was put into a gap is still what stands there without it, and what is only written there is no block to take out. */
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
/** Each block with an id of its own, those that were put into gaps by asTaken, too. */
function withIds(saved) {
  let count = 0;
  return mapBlocks(saved, (block) => ({ ...block, id: `b${++count}` }));
}

/** The template in the language of the person, with the comments on its blocks and in its code. */
export function written({ project, comments = {} }, language) {
  const inLogic = (fn) => (all) => ({ ...all, logic: Object.fromEntries(Object.entries(all.logic).map(([name, logic]) => [name, { ...logic, blocks: fn(logic.blocks, { project, name }) }])) });
  // (What comes to light when something is taken out of a gap is in the person's language already, like in the drawer.)
  const whole = inLogic((blocks, { name }) => withIds(mapBlocks(blocks, (block) => asTaken(block, { project: { ...project, language }, name }))))(project);
  const say = (text) => comments[language]?.[text] ?? text;
  const inCode = (code) => Object.entries(comments[language] || {}).reduce((all, [text, now]) => all.replaceAll(text, now), code);
  const turned = inLogic((blocks) => mapBlocks(blocks, (block) => (block.icons?.comment ? note(say(block.icons.comment.text), block) : block)))(turnTo(tidy(whole), language));
  return {
    ...turned,
    logic: Object.fromEntries(Object.entries(turned.logic).map(([name, logic]) => [name, { ...logic, text: inCode(logic.text) }])),
    files: Object.fromEntries(Object.entries(turned.files).map(([name, body]) => [name, inCode(body)])),
  };
}
