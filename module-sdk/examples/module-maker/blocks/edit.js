// What can be done to the blocks of a screen from elsewhere, on how Blockly saves them: { blocks: { languageVersion: 0, blocks: [{ type, id, x, y, fields, inputs, next }] } }.
// Nothing of Blockly is needed for it.
import { t } from '../../../kit/texts.js';
import { allParts, mapBlocks, screenOfPart, setLogic } from '../model/project.js';
import { screenTitle } from '../ui/screenTitle.js';
import { argsOf, blockOf } from './catalogue.js';

/** Where the first block goes, and how far the next one is from it. */
const FIRST = 32;
const APART = 56;

export const newId = () => Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 7)).join('');
export const topBlocks = (saved) => saved?.blocks?.blocks || [];
export const savedWith = (saved, blocks) => ({ ...saved, blocks: { languageVersion: 0, ...saved?.blocks, blocks } });
/** The blocks that are right inside this one: what stands in its rooms, and the one under it. */
export const innerOf = (block) => [...Object.values(block.inputs || {}).map((input) => input.block || input.shadow), block.next?.block].filter(Boolean);
/** This block and all in it and under it. */
export const allBlocks = (block) => [block, ...innerOf(block).flatMap(allBlocks)];
export const findBlock = (saved, id) => topBlocks(saved).flatMap(allBlocks).find((block) => block.id === id);

const isDoing = (block) => blockOf(block.type)?.is === 'do';
const LINE = 50; // of a block, and of each further line in it
const ROOM = 44; // around what stands in a block
const DEEP = 6; // for a value in a value in a value
const isRoom = (key) => /^(?:DO|ELSE)/.test(key);
const inGaps = (block, rooms) => Object.entries(block.inputs || {}).filter(([key]) => isRoom(key) === rooms).map(([, input]) => input.block || input.shadow).filter(Boolean);
const deepOf = (block) => Math.max(0, ...inGaps(block, false).map((value) => 1 + deepOf(value)));
/** How tall a stack is on the page, or a little less than this: nothing is drawn here. */
export function heightOf(block) {
  const known = blockOf(block.type) || {};
  const { elseif = 0, else: last } = block.extraState || {};
  const rooms = inGaps(block, true);
  const many = Math.max(rooms.length, argsOf(known).some(({ body }) => body) ? 1 + elseif + !!last : 0);
  const further = (known.more || []).filter(([text]) => /\p{L}/u.test(text)).length + Object.keys(block.inputs || {}).filter((key) => key.startsWith('FIELD_')).length; // (those with words: 'and with the answer %1')
  const inside = rooms.reduce((sum, one) => sum + heightOf(one), (many - rooms.length) * LINE + (many && many * ROOM - ROOM / 2));
  return LINE * (1 + further) + DEEP * Math.max(0, deepOf(block) - 2) + inside + (block.next ? heightOf(block.next.block) : DEEP);
}
/** A place where nothing is: under all the others, at the left. */
export function freePlace(saved) {
  const tops = topBlocks(saved);
  if (!tops.length) return { x: FIRST, y: FIRST };
  return { x: Math.round(Math.min(...tops.map((b) => b.x || 0))), y: Math.round(Math.max(...tops.map((b) => (b.y || 0) + heightOf(b))) + APART) };
}

const isFor = (block, type, part) => block.type === type && (type === 'when_opens' || block.fields?.PART === part);
/**
 * The blocks for when something happens to a part (kind: one of EVENTS in model/catalogue.js), or a screen opens ('opens'): the ones that are there, or new ones at a free place. Gives { project, block: its id }; block is
 * null where the screen is written in code.
 */
export function addHandler(project, { kind, part, screen = screenOfPart(project, part) }) {
  const logic = project.logic[screen];
  if (!screen || logic?.use === 'code') return { project, block: null };
  const type = `when_${kind}`;
  const tops = topBlocks(logic?.blocks);
  const there = tops.find((block) => isFor(block, type, part));
  if (there) return { project, block: there.id };
  const block = { type, id: newId(), ...freePlace(logic?.blocks), ...(part && { fields: { PART: part } }) };
  return { project: setLogic(project, screen, { use: 'blocks', blocks: savedWith(logic?.blocks, [...tops, block]) }), block: block.id };
}

/** How many blocks run when something happens to this part (without it: in the whole screen). */
export function countIn(project, screen, part) {
  const logic = project.logic[screen];
  if (!logic || logic.use === 'code') return 0;
  const tops = topBlocks(logic.blocks).filter((block) => blockOf(block.type)?.is === 'when' && (!part || block.fields?.PART === part));
  return tops.flatMap(allBlocks).filter(isDoing).length;
}

const partNamed = (project, name) => Object.values(project.screens).flatMap((s) => [...allParts(s.parts), ...s.bar]).find((p) => p.name === name);
/** What people see on a part: 'Add a glass', or its name when it has no words. of: 'pressed' where it is about pressing it, which for a field is Enter. */
export function partTitle(project, name, of) {
  const part = partNamed(project, name);
  const { text, label, hint, words } = part?.props || {};
  const title = [part?.label, text, label, hint, words].find((one) => typeof one === 'string' && /[\p{L}\p{N}]/u.test(one.replace(/\{[^}]*\}/g, '')))?.trim() || name;
  return of === 'pressed' && isField(part?.type) ? t('Enter in “{name}”', { name: title }) : title;
}
/** One that is written in: it isn't pressed, but Enter is in it. */
export const isField = (type) => type === 'textField' || type === 'numberField';
/** A block in words, as it is read: 'when Add a glass is pressed'. project: to call parts and screens what people call them. */
export function describe(block, project) {
  const known = blockOf(block?.type);
  if (!known) return block?.type || '';
  if (block.type === 'text' || block.type === 'words') return t('“{words}”', { words: block.fields?.TEXT ?? '' });
  const args = known.args || [];
  const say = (arg) => {
    if (arg.input) {
      const inner = block.inputs?.[arg.input]?.block || block.inputs?.[arg.input]?.shadow;
      return inner ? describe(inner, project) : '…';
    }
    const value = block.fields?.[arg.field] ?? arg.start ?? '';
    if (arg.pick === 'part' && project) return partTitle(project, value, arg.of);
    if (arg.pick === 'screen' && project) return screenTitle(project, value);
    return arg.options ? t(arg.options.find(([v]) => v === value)?.[1] ?? arg.options[0][1]) : String(value);
  };
  return t(known.text).replace(/%(\d)/g, (_, n) => say(args[n - 1] || {})).trim();
}

/** A function gets another name where it is used: in this file, and those of "shared" everywhere. */
export function renameCalls(project, file, from, to) {
  const rename = (block) => ((block.type === 'run' || block.type === 'result') && block.fields?.NAME === from ? { ...block, fields: { ...block.fields, NAME: to } } : block);
  const mine = (name) => name === file || file === 'shared';
  return { ...project, logic: Object.fromEntries(Object.entries(project.logic).map(([name, l]) => [name, l.blocks && mine(name) ? { ...l, blocks: mapBlocks(l.blocks, rename) } : l])) };
}

