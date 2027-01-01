// The functions that people make ("to do …" in blocks, function in code), as other places have to know them: [{ name, inputs: [names], gives, async }].
import { allBlocks } from './edit.js';
import { readBlocks } from './generate.js';
import { inputNames } from './write/when.js';
import { ownName } from './write/writer.js';

/** Those in blocks, before any code is written: whether one waits is only known then. */
export const listed = (tops) =>
  tops.filter((block) => block.type === 'function').map((block) => ({
    name: ownName(block.fields?.NAME, 'myBlock'),
    inputs: inputNames({ own: ownName }, block),
    gives: allBlocks(block).some((one) => one.type === 'give_back'),
    async: false,
  }));

const made = new WeakMap(); // the blocks of "shared" -> { project, functions }
const FUNCTION = /^export\s+(async\s+)?(?:function\s*([\p{L}_$][\p{L}\p{N}_$]*)\s*\(([^)]*)\)|const\s+([\p{L}_$][\p{L}\p{N}_$]*)\s*=\s*(async\s+)?(?:\(([^)]*)\)|([\p{L}_$][\p{L}\p{N}_$]*))\s*=>)/gmu;
/** The names of what a function is given: '{ a }, b = 2' has no name for the first one. */
const inputs = (text) => text.split(',').map((one, i) => /^\s*([\p{L}_$][\p{L}\p{N}_$]*)/u.exec(one)?.[1] || (one.trim() && `value${i + 1}`)).filter(Boolean);

/** All functions of a file: 'shared', or a screen. */
export function functionsOf(project, file) {
  const logic = project.logic[file];
  if (!logic) return [];
  if (logic.use === 'code') {
    return [...String(logic.text || '').matchAll(FUNCTION)].map(([, one, name, given, arrow, two, more, single]) => ({ name: name || arrow, inputs: inputs(given ?? more ?? single ?? ''), gives: true, async: !!(one || two) }));
  }
  if (!logic.blocks) return [];
  const last = made.get(logic.blocks);
  if (last && last.data === project.data && last.screens === project.screens) return last.functions;
  const functions = readBlocks(logic.blocks, { project, name: file }).made;
  made.set(logic.blocks, { data: project.data, screens: project.screens, functions });
  return functions;
}
