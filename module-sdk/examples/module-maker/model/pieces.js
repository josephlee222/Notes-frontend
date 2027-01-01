// What a screen does, in pieces that can be taken out one by one: each handler and each function is one. This is for blocks; ownCode.js gives the same for code.
//
//   tops         [{ id, makes: [names of functions], block, part }]. block: one that says what a handler is (see describe()), also for code; part: the part it is about
//   used(ids)    those pieces and all that they need of this file: a Set of ids
//   calls(ids)   the names that they use and that aren't made in this file
//   cut(ids)     what a screen does that has only these: { use, text, blocks }
//   says(ids)    a text that is the same for pieces that do the same, or null for what can't be there for two at once
import { blockOf } from '../blocks/catalogue.js';
import { allBlocks, freePlace, newId, savedWith, topBlocks } from '../blocks/edit.js';
import { ownName } from '../blocks/write/writer.js';
import { ALONE, mapBlocks, QUOTED } from './inLogic.js';
import { freeName } from './names.js';

/** calls: Map of id -> the names that a piece uses; along: Map of id -> ids of pieces that always come with it. */
export function piecesOf(tops, calls, { cut, says, along = new Map() }) {
  const makers = new Map(tops.flatMap(({ id, makes }) => makes.map((name) => [name, id])));
  const used = (ids) => {
    const all = new Set(ids);
    // (What is added on the way is looked at, too.)
    for (const id of all) {
      for (const name of calls.get(id)) if (makers.has(name)) all.add(makers.get(name));
      for (const other of along.get(id) || []) all.add(other);
    }
    return all;
  };
  return { tops, makers, used, calls: (ids) => new Set([...ids].flatMap((id) => [...calls.get(id)]).filter((name) => !makers.has(name))), cut, says };
}

const WORD = /[\p{L}_$][\p{L}\p{N}_$]*/gu;
const isCall = ({ type }) => type === 'run' || type === 'result';
const hasCode = ({ type }) => type === 'code' || type === 'code_value';
const nameOf = ({ fields }) => ownName(fields?.NAME, 'myBlock');
const callsIn = (top) => allBlocks(top).flatMap((block) => (isCall(block) ? [nameOf(block)] : hasCode(block) ? String(block.fields?.CODE ?? '').match(WORD) || [] : []));
/** A block without what is different in every copy of it. */
const plain = (key, value) => (['id', 'x', 'y', 'collapsed', 'icons'].includes(key) ? undefined : value);

export function blockPieces(saved) {
  // (By their place in the list: blocks from elsewhere may have no id.)
  const tops = topBlocks(saved).map((block, i) => ({ id: String(i), makes: block.type === 'function' ? [nameOf(block)] : [], block, part: block.fields?.PART })).filter(({ block }) => blockOf(block.type)?.is === 'when');
  const of = (ids) => tops.filter(({ id }) => ids.has(id)).map(({ block }) => block);
  return piecesOf(tops, new Map(tops.map(({ id, block }) => [id, new Set(callsIn(block))])), {
    cut: (ids) => ({ use: 'blocks', text: '', blocks: savedWith(null, of(ids)) }),
    says: (ids) => of(ids).map((block) => JSON.stringify(block, plain)).sort().join('\n'),
  });
}

const PIECE = new RegExp(`${QUOTED.source}|${ALONE}${WORD.source}`, 'gu');
/** A few lines of code in which names become others: what stands in quotes, behind a dot and before a colon stays. */
const inLines = (code, names) =>
  code.replace(PIECE, (piece, at) => {
    if (piece[0] === '`') return piece.replace(/\$\{([^{}]*)\}/g, (_, inner) => `\${${inLines(inner, names)}}`);
    const isKey = /^\s*:/.test(code.slice(at + piece.length)) && /[{,]\s*$/.test(code.slice(0, at));
    return isKey ? piece : (names.get(piece) ?? piece);
  });
/** Blocks that call functions by the names these have now. names: Map of name -> the new one. */
export const withCalls = (saved, names) =>
  mapBlocks(saved, (block) => {
    if (isCall(block) && names.has(nameOf(block))) return { ...block, fields: { ...block.fields, NAME: names.get(nameOf(block)) } };
    return hasCode(block) && block.fields?.CODE ? { ...block, fields: { ...block.fields, CODE: inLines(String(block.fields.CODE), names) } } : block;
  });

/**
 * Blocks of somewhere else go under these: { blocks, names }. A function that is here already, with the same in it, isn't there twice; another one of the same name, or of one in `avoid`, gets a
 * new one, that isn't in `taken` either. names: Map of name -> the new one.
 */
export function joinBlocks(mine, theirs, { avoid = new Set(), taken = [] } = {}) {
  const here = blockPieces(mine);
  const names = new Map();
  const isSame = (now, name) => here.makers.has(name) && here.says(here.used([here.makers.get(name)])) === now.says(now.used([now.makers.get(name)]));
  let now = blockPieces(theirs);
  // (With a new name in them, those that call it are others than the ones here, too. So one after the other.)
  for (let name; (name = [...now.makers.keys()].find((one) => (here.makers.has(one) && !isSame(now, one)) || (!here.makers.has(one) && avoid.has(one)))); ) {
    const to = freeName(name, [...here.makers.keys(), ...now.makers.keys(), ...avoid, ...taken]);
    names.set(name, to);
    const maker = now.makers.get(name);
    theirs = withCalls(savedWith(theirs, topBlocks(theirs).map((block, i) => (String(i) === maker ? { ...block, fields: { ...block.fields, NAME: to } } : block))), new Map([[name, to]]));
    now = blockPieces(theirs);
  }
  const double = new Set([...here.makers.keys()].map((name) => now.makers.get(name)));
  const more = topBlocks(mapBlocks(theirs, (block) => ({ ...block, id: newId() }))).filter((_, i) => !double.has(String(i)));
  const to = freePlace(mine);
  const [x, y] = ['x', 'y'].map((key) => to[key] - Math.min(...more.map((block) => block[key] || 0)));
  return { blocks: savedWith(mine, [...topBlocks(mine), ...more.map((block) => ({ ...block, x: (block.x || 0) + x, y: (block.y || 0) + y }))]), names };
}
