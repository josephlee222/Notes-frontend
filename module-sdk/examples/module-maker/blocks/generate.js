// The code that blocks stand for, as a person would write it: it is what runs, what the code view shows, and what is left when somebody goes on in code. write/writer.js
// has the tools, the other files of write/ what each block becomes. Nothing of Blockly here: it reads what Blockly saves.
import { t } from '../../../kit/texts.js';
import { partNames, partsOf } from '../model/project.js';
import { blockOf } from './catalogue.js';
import { topBlocks } from './edit.js';
import { functionsOf, listed } from './functions.js';
import { KIT } from './kitNames.js';
import { givenOf } from './types.js';
import { CODE } from './write/code.js';
import { DATA } from './write/data.js';
import { LOGIC, MATHS } from './write/logic.js';
import { MESSAGES } from './write/messages.js';
import { isOff } from './write/names.js';
import { NOTES } from './write/notes.js';
import { SCREEN } from './write/screen.js';
import { DATES, WORDS } from './write/text.js';
import { unmarked } from './write/tools.js';
import { WHEN } from './write/when.js';
import { commentLines, makeWriter, unknown } from './write/writer.js';

const WRITE = { ...WHEN, ...SCREEN, ...DATA, ...NOTES, ...MESSAGES, ...LOGIC, ...MATHS, ...WORDS, ...DATES, ...CODE };
/** Whether there is code for this block: catalogue.test.js asks it about all of them. */
export const isWritten = (type) => Object.hasOwn(WRITE, type);

const byPlace = (a, b) => (a.y || 0) - (b.y || 0) || (a.x || 0) - (b.x || 0);
const byName = (a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1);
const line = (names, from) => (names.length ? [`import { ${names.sort(byName).join(', ')} } from '${from}';`] : []);

/** Everything there is to know of the blocks of a file: what codeFrom() gives, and for the editor types (block -> what it is) and reach (block -> the names it can use). */
export function readBlocks(saved, { project, name }) {
  const tops = topBlocks(saved).filter((block) => !isOff(block)).sort(byPlace);
  const shared = name === 'shared' ? [] : functionsOf(project, 'shared');
  const own = listed(tops);
  const known = {
    saved,
    parts: new Map([...partsOf(project).map((part) => [part.name, part.type]), ...partNames(project).map((one) => [one, null])].reverse()),
    given: givenOf(project, name),
    alias: new Set(),
    functions: new Map([...shared.map((fn) => [fn.name, { ...fn, shared: true }]), ...own.map((fn) => [fn.name, fn])]),
  };
  // Once more for as long as something is different from what was thought: a function waits that calls one that waits, and so on.
  for (let round = 0; ; round++) {
    const w = makeWriter({ project, name, write: WRITE, known });
    const parts = writeAll(w, tops, saved);
    const alias = new Set([...w.kitUsed].filter((one) => w.mine.has(one) || known.functions.has(one)));
    const changed = alias.size !== known.alias.size || w.made.some((fn) => known.functions.get(fn.name).async !== fn.async || known.functions.get(fn.name).gives !== fn.gives);
    if (!changed || round > 20) return finished(w, parts, name);
    known.alias = alias;
    for (const fn of w.made) known.functions.set(fn.name, { ...known.functions.get(fn.name), ...fn });
  }
}

function writeAll(w, tops, saved) {
  const parts = [];
  const comments = (saved?.workspaceComments || []).map((comment) => ({ comment, x: comment.x, y: comment.y }));
  for (const block of [...tops, ...comments].sort(byPlace)) {
    if (block.comment) {
      if (block.comment.text?.trim()) parts.push(commentLines(block.comment.text));
      continue;
    }
    const is = blockOf(block.type)?.is;
    if (is === 'when') {
      const lines = WRITE[block.type](w, block);
      if (lines) parts.push([...(block.icons?.comment?.text ? commentLines(block.icons.comment.text) : []), ...lines]);
      continue;
    }
    // What lies about does nothing. (The editor wants to know all the same what fits in there.)
    w.quietly(() => (is === 'value' ? w.valueOf(block) : w.fn(block)));
    w.problem(block, is ? t('This does nothing as long as it is not under a block “when …”.') : unknown(), is ? 'hint' : 'error');
  }
  return parts;
}

function finished(w, parts, name) {
  const imports = [
    ...line([...w.kitUsed].filter((one) => KIT.has(one)).map((one) => (w.known.alias.has(one) ? `${one} as ${one}_` : one)), './kit.js'),
    ...line([...w.sharedUsed], './shared.js'),
  ];
  const body = parts.map((lines) => lines.join('\n')).join('\n\n');
  const text = body ? `${imports.length ? `${imports.join('\n')}\n\n` : ''}${body}\n` : '';
  const { code, lines, heads } = unmarked(text);
  return { code, lines, heads, problems: w.problems(), functions: name === 'shared' ? w.made.map((fn) => fn.name) : [], made: w.made, types: w.types, reach: w.reach };
}

/**
 * { code, problems: [{ block, text, level }], functions, lines, heads }: the whole file of a screen, or of the shared functions. level: 'error' for what won't work, 'warning' for
 * what may not be meant, 'hint' for what isn't finished. functions: the names of those that it has for others. lines: the block that each line comes from;
 * heads: { line: the block } for an `if` that shares its line with what is inside.
 */
export function codeFrom(saved, { project, name }) {
  const { code, problems, functions, lines, heads } = readBlocks(saved, { project, name });
  return { code, problems, functions, lines, heads };
}
