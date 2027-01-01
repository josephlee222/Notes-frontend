// What people choose is kept as it is written in the project, in every language: a Choice keeps 'Small' and shows '小'. So where such a text is compared with or put
// into data, it stays as it is, though the block with the words in it is one that is translated everywhere else.
import { partsOf } from '../../model/project.js';
import { allBlocks, topBlocks } from '../edit.js';
import { TEXT } from '../types.js';
import { textValue } from './tools.js';

const asked = new WeakMap(); // the blocks of a file -> the texts that "let choose" has in it
function askedIn(blocks) {
  if (!asked.has(blocks)) {
    const lists = topBlocks(blocks).flatMap(allBlocks).filter((block) => block.type === 'choose').map((block) => block.inputs?.LIST?.block || block.inputs?.LIST?.shadow);
    asked.set(blocks, new Set(lists.flatMap((list) => Object.values(list?.inputs || {})).map(({ block, shadow }) => (block || shadow)?.fields?.TEXT)));
  }
  return asked.get(blocks);
}
const choices = (project, fits = () => true) => partsOf(project).filter((part) => part.type === 'choice' && Array.isArray(part.props.options) && fits(part.props.data));
const plainly = (v, isOne) => (v.words && !v.words.given.length && isOne(v.words.text) ? textValue(v.words.text, TEXT) : v);

/** A value that is compared: as it is written where it is one of those that can be chosen on a screen or that these blocks let choose. */
export const asChosen = (w, v) =>
  plainly(v, (text) => choices(w.project).some((part) => part.props.options.includes(text)) || [w.known.saved, w.project.logic.shared?.blocks].some((blocks) => blocks && askedIn(blocks).has(text)));
/** A value for what a Choice keeps its choice in: fits(where) says whether it is that one. */
export const forChoice = (w, v, fits) => plainly(v, (text) => choices(w.project, fits).some((part) => part.props.options.includes(text)));
