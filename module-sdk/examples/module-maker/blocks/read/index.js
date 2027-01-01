// Code as blocks. Nothing is only thought to be right: the blocks are written as code again, and the trees of both have to mean the same (same.js). Where they don't, that place
// stays code, first as small as it can be and then more of what is around it, until they do.
import { lineAt } from '../../code/parse.js';
import { inHoles } from '../../made/expr.js';
import { codeOf } from '../../model/logic.js';
import { mapBlocks, setLogic } from '../../model/project.js';
import { textsOf } from '../../model/words.js';
import { arrange, asFromDrawer } from '../arrange.js';
import { allBlocks, topBlocks } from '../edit.js';
import { functionsOf } from '../functions.js';
import { codeFrom } from '../generate.js';
import { withComments } from './comments.js';
import { goesOnIn } from './goesOn.js';
import { makeBlocks, placeOf } from './maker.js';
import { withBlockNames } from './names.js';
import { uses } from './nodes.js';
import { sameTop } from './same.js';
import { treeOf } from './tree.js';
import { whyText } from './why.js';

/** How often it is tried before all of a handler stays code. */
const ROUNDS = 80;
const withoutPlace = (block) => Object.fromEntries(Object.entries(block).filter(([key]) => key !== 'at'));
const isCode = (block) => block.type === 'code' || block.type === 'code_value';

/** The next place to keep as code, of where two trees differ: the smallest first, then the whole value, the line, and what is around that. */
function nextPlace(trail, kept) {
  const line = trail.findIndex((one) => one.line);
  const values = trail.slice(0, Math.max(line, 0));
  return [values[0], values.at(-1), ...trail.slice(values.length)].find((one) => one?.at && !kept.has(placeOf(one.at)));
}

/** { saved, texts } for a file with the names that blocks have; null when it can't be. */
function proved(code, world) {
  const { project, name } = world;
  const { tops } = treeOf(code, world);
  const functions = new Map([...(name === 'shared' ? [] : functionsOf(project, 'shared')), ...tops.filter((top) => top.k === 'function').map((top) => ({ name: top.name, inputs: top.params.map((p) => p.name) }))].map((fn) => [fn.name, fn]));
  const kept = new Set();
  const goesOn = goesOnIn(code, world);
  // (A handler that does nothing isn't written at all.)
  const written = tops.filter((top) => top.k === 'function' || top.body.length);
  for (let round = 0; round <= ROUNDS + 1; round++) {
    const texts = new Map();
    const { stackOf } = makeBlocks({ world, code, functions, kept, texts });
    const saved = asFromDrawer(arrange(tops.map(stackOf)), { project, name });
    const back = codeFrom(saved, { project, name }).code;
    const again = treeOf(back, world).tops || [];
    const wrong = written.map((top, i) => ({ top, ...(again[i] && again.length === written.length ? sameTop(again[i], top, goesOn) : { trail: [] }) })).filter(({ same }) => !same);
    if (!wrong.length) return { saved, texts };
    // (What runs a function may be right once that is: whether it waits for something hangs on it.)
    const first = wrong.filter(({ top }) => top.k === 'function');
    for (const { top, trail } of first.length ? first : wrong) kept.add(placeOf((round < ROUNDS && nextPlace(trail, kept))?.at || top.inner));
  }
  return null;
}

/** Where it couldn't be done at all: what runs asks for something that blocks don't have there, as the item of what is in no list. */
function lostIn(code, world) {
  const { tops } = treeOf(code, world);
  const top = tops.find(({ params, body }) => params.some((p) => p.gone && uses(body, p.one))) || tops[0];
  return { why: 'head', line: lineAt(code, top.at[0]).line, given: {} };
}

/**
 * The code of a screen, or of the shared functions, as blocks:
 *   { blocks, things, asCode, left: [{ line, text }], back, texts }    things: how many handlers and functions, asCode: how many of those have code in them, left: what stays code,
 *                                                                     back: the code that the blocks are now, texts: words that are written in another way in them
 * or { blocks: null, why, line, given }: why not (why.js says it in words). project: with the data, the screens and the shared functions that the code knows.
 */
export function blocksFrom(code, { project, name }) {
  const named = withBlockNames(code, name);
  if (named.why) return { blocks: null, ...named };
  const world = { project, name, functions: new Map() };
  const made = proved(named.code, world);
  if (!made) return { blocks: null, ...lostIn(named.code, world) };
  const tops = topBlocks(made.saved).map(allBlocks);
  const left = tops.flat().filter(isCode).map(({ at, fields }) => ({ line: lineAt(named.code, at[0]).line, text: fields.CODE }));
  const blocks = mapBlocks(withComments(made.saved, named.code), withoutPlace);
  return { blocks, things: tops.length, asCode: tops.filter((all) => all.some(isCode)).length, left, back: codeFrom(blocks, { project, name }).code, texts: made.texts };
}

/** The translations of a project, for words that are written in another way now. */
function withTexts(project, texts) {
  if (!texts.size) return project;
  const used = new Set(textsOf(project).map(({ text }) => text));
  const words = Object.entries(project.words).map(([language, all]) => {
    const now = { ...all };
    for (const [text, { text: is, as }] of texts) {
      if (!Object.hasOwn(all, text)) continue;
      now[is] ??= inHoles(all[text], (hole) => as.get(hole) ?? hole);
      if (!used.has(text)) delete now[text];
    }
    return [language, now];
  });
  return { ...project, words: Object.fromEntries(words) };
}
/**
 * A project with blocks in place of code: { project, things, asCode, left: [{ name, line, text, why }] }. names: which files, all that are code when it isn't said. A file that can't be
 * blocks stays as it is, and is in `left` with why.
 */
export function withBlocks(project, names = Object.keys(project.logic).filter((name) => project.logic[name].use === 'code')) {
  const all = { project, things: 0, asCode: 0, left: [] };
  // (The screens use the shared functions.)
  for (const name of names.toSorted((a, b) => (b === 'shared') - (a === 'shared'))) {
    const { code } = codeOf(all.project, name);
    if (!code.trim()) continue;
    const { blocks, why, line, given, things, asCode, left, texts } = blocksFrom(code, { project: all.project, name });
    if (!blocks) {
      const many = (code.match(/^(?:when\.|(?:export |async )*function )/gm) || ['']).length;
      all.things += many;
      all.asCode += many;
      all.left.push({ name, line, text: code.split('\n')[line - 1].trim(), why: whyText({ why, line, given }) });
      continue;
    }
    all.things += things;
    all.asCode += asCode;
    all.left.push(...left.map((one) => ({ name, ...one })));
    all.project = withTexts(setLogic(all.project, name, { use: 'blocks', blocks, text: '' }), texts);
  }
  return all;
}

/** Whether two files do the same. project and name: as for blocksFrom. */
export function sameCode(a, b, { project, name }) {
  const [one, two] = [a, b].map((code) => withBlockNames(code, name)).map((named) => (named.why ? null : treeOf(named.code, { project, name, functions: new Map() }).tops));
  const goesOn = goesOnIn(b, { project, name });
  return !!one && !!two && one.length === two.length && one.every((top, i) => sameTop(top, two[i], goesOn).same && sameTop(two[i], top, goesOn).same);
}
