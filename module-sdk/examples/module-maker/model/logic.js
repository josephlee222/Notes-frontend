// What a screen does, as the text of its file: written by hand, or made from its blocks.
import { topBlocks } from '../blocks/edit.js';
import { codeFrom } from '../blocks/generate.js';

const made = new WeakMap(); // blocks -> name of the screen -> what they gave last, for the project they were made in
const NOTHING = { code: '', use: 'code', problems: [], functions: [] };

/** Whether what a screen does (logic[name]) is anything, and whether it is written in code. */
export const does = (logic) => !!logic && (logic.use === 'code' ? !!logic.text.trim() : topBlocks(logic.blocks).length > 0);
export const isCode = (logic) => logic?.use === 'code' && does(logic);
/** Whether any code is there at all. */
export const hasLogic = (project, name) => !!codeOf(project, name).code.trim();

/**
 * { code, use, problems, functions }: the whole file, with its imports. problems: [{ block, text }] what isn't right in the blocks; functions: the names of
 * those it has for others. Of blocks also lines and heads: which of them each line comes from, see blocks/generate.js.
 */
export function codeOf(project, name) {
  const logic = project.logic[name];
  if (!logic) return NOTHING;
  if (logic.use === 'code') return { ...NOTHING, code: logic.text, functions: functionsIn(logic.text) };
  if (!logic.blocks) return { ...NOTHING, use: 'blocks' };
  const shared = name === 'shared' ? null : project.logic.shared;
  const all = made.get(logic.blocks) || made.set(logic.blocks, new Map()).get(logic.blocks);
  const last = all.get(name);
  if (last && last.data === project.data && last.screens === project.screens && last.shared === shared) return last.result;
  const result = { use: 'blocks', ...codeFrom(logic.blocks, { project, name }) };
  all.set(name, { data: project.data, screens: project.screens, shared, result });
  return result;
}
/** The names of the functions that code gives to others. */
export const functionsIn = (code) => [...String(code || '').matchAll(/^export\s+(?:async\s+)?(?:function\*?\s+|const\s+|let\s+)([\p{L}_$][\p{L}\p{N}_$]*)/gmu)].map((m) => m[1]);
