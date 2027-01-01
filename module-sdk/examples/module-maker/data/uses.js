// Where a piece of data is used: in the parts, in the blocks and in the code. For who deletes it or makes another kind of it.
import { holes, namesIn } from '../made/expr.js';
import { kindOf, propsOf } from '../model/catalogue.js';
import { ALONE, gives, itemIn, QUOTED } from '../model/inLogic.js';
import { fieldsOf, listsOfParts, mapBlocks } from '../model/project.js';
import { atLogic, atPart } from '../problems/titles.js';

const SUMS = ['sum', 'yesSum', 'list', 'data'];
const TEXTS = ['text', 'picture', 'label'];
/** The sums in a property, those in its words too. */
export function sumsIn(value, kind) {
  if (kind === 'options') return Array.isArray(value) ? value.flatMap((v) => holes(v)) : [];
  if (typeof value !== 'string' || !value) return [];
  return SUMS.includes(kind) ? [value] : TEXTS.includes(kind) ? holes(value) : [];
}
// (The same sums are looked at again for each piece of data, and after each change.)
const read = new Map();
function namesOf(sum) {
  let names = read.get(sum);
  if (!names) {
    if (read.size > 2000) read.clear();
    read.set(sum, (names = namesIn(sum)));
  }
  return names;
}
const inSums = (sums, name) => sums.some((sum) => namesOf(sum).includes(name));
const inText = (text, name) => inSums(holes(text), name);

/** Code without its comments; what stands in quotes stays. */
export const withoutComments = (code) => String(code || '').replace(QUOTED, (all) => (all[0] === '/' ? all.replace(/[^\n]/g, ' ') : all));
const escape = (name) => name.replace(/[$]/g, '\\$&');
/** The lines (from 1) on which code uses this data. */
export function linesWith(code, name) {
  const plain = withoutComments(code);
  const own = escape(name);
  const end = '(?![\\p{L}\\p{N}_$])';
  const patterns = [
    new RegExp(`${ALONE}data\\s*(?:\\?\\.|\\.)\\s*${own}${end}`, 'gu'),
    new RegExp(`${ALONE}data\\s*(?:\\?\\.\\s*)?\\[\\s*(['"])${own}\\1`, 'gu'),
    new RegExp(`(?:(?<![\\p{L}\\p{N}_$.])reset|when\\s*\\.\\s*changes)\\s*\\(\\s*(['"])${own}\\1`, 'gu'),
    new RegExp(`\\{[^{}]*(?<![\\p{L}\\p{N}_$])${own}${end}[^{}]*\\}\\s*=\\s*data(?![\\p{L}\\p{N}_$.])`, 'gu'),
  ];
  const found = new Set(patterns.flatMap((pattern) => [...plain.matchAll(pattern)].map((m) => m.index)));
  // (And what stands in {…} in a text of it.)
  for (const m of plain.matchAll(QUOTED)) if (/^['"].*\{/.test(m[0]) && inText(m[0].slice(1, -1), name) && !gives(plain.slice(m.index + m[0].length, m.index + m[0].length + 500), name)) found.add(m.index);
  return [...new Set([...found].map((at) => plain.slice(0, at).split('\n').length))].sort((a, b) => a - b);
}

/** The ids of the blocks that use it. project: to know where a thing of a list has a field of the same name, which is meant there. */
export function blocksWith(saved, name, project) {
  const found = [];
  const look = (block, list) => {
    const { DATA, SUM, TEXT, ONE } = block.fields || {};
    const isField = Object.hasOwn(project?.data[list]?.fields || {}, name);
    if (DATA === name || (!isField && ((typeof SUM === 'string' && inSums([SUM], name)) || [TEXT, ONE].some((text) => typeof text === 'string' && inText(text, name))))) found.push(block.id);
    return block;
  };
  mapBlocks(saved, look, project && itemIn(listsOfParts(project)));
  return found;
}

/**
 * [{ kind, name, screen?, part?, count?, at }]: every place that uses this data, once. kind: 'part' (part: the part itself), 'bar' (a button in the app bar), 'screen' (its title or
 * its search), 'blocks' or 'code' (name: the screen, 'shared' or a file; count: how many blocks or lines). at: fields for setView.
 */
export function usesOf(project, name) {
  const uses = [];
  for (const [screen, { title, parts, bar = [], search }] of Object.entries(project.screens)) {
    if (search === name || inText(title, name)) uses.push({ kind: 'screen', name: screen, screen, at: atPart(screen, null) });
    for (const button of bar) if (inText(button.label, name)) uses.push({ kind: 'bar', name: button.name, screen, part: button, at: atPart(screen, button.name) });
    // (hidden: in a list a field of its things comes before data of the same name.)
    (function look(list, hidden) {
      for (const part of list) {
        const fields = kindOf(part.type)?.repeats ? Object.keys(fieldsOf(project, part.props.items) || {}) : [];
        const inside = hidden || fields.includes(name);
        const used = propsOf(part.type).some(({ key, kind }) => !(part.type === 'list' && key === 'only' ? inside : hidden) && inSums(sumsIn(part.props[key], kind), name));
        if (used) uses.push({ kind: 'part', name: part.name, screen, part, at: atPart(screen, part.name) });
        if (part.parts) look(part.parts, inside);
      }
    })(parts, false);
  }
  const inLogic = (where) => {
    const logic = project.logic[where];
    if (!logic) return;
    if (logic.use === 'code') inCode(where, logic.text);
    else {
      const blocks = blocksWith(logic.blocks, name, project);
      if (blocks.length) uses.push({ kind: 'blocks', name: where, count: blocks.length, at: atLogic(project, where, { block: blocks[0] }) });
    }
  };
  const inCode = (where, code) => {
    const lines = linesWith(code, name);
    if (lines.length) uses.push({ kind: 'code', name: where, count: lines.length, at: atLogic(project, where, { line: lines[0] }) });
  };
  for (const where of [...Object.keys(project.screens), 'shared']) inLogic(where);
  for (const [file, body] of Object.entries(project.files)) if (file.endsWith('.js')) inCode(file, body);
  return uses;
}
