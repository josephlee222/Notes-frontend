// What the screens do in an answer, as blocks. Where there were blocks before, those that do the same as now stay as they are, with their place on the page and what somebody wrote on them.
import { allBlocks, freePlace, heightOf, newId, savedWith, topBlocks } from '../blocks/edit.js';
import { codeFrom } from '../blocks/generate.js';
import { sameCode, withBlocks } from '../blocks/read/index.js';
import { isOff } from '../blocks/write/names.js';
import { mapBlocks, setLogic } from '../model/project.js';
import { shared } from './share.js';

const WIDE = 400; // of a stack, about: what is further to the side isn't under it
/** What a stack is about: when “Add” is pressed, the function that is called so. */
const headOf = ({ type, fields }) => JSON.stringify([type, fields]);
/** A stack with ids that no other block has, at a place. */
const placed = (top, { x, y }) => ({ ...topBlocks(mapBlocks(savedWith(null, [top]), (block) => ({ ...block, id: newId() })))[0], x, y });

/** The code of each stack: Map of its first block -> the lines, as they are among the others. */
function codesOf(saved, at) {
  const { code, lines } = codeFrom(saved, at);
  const topOf = new Map(topBlocks(saved).flatMap((top) => allBlocks(top).map(({ id }) => [id, top])));
  const codes = new Map();
  for (const [i, line] of code.split('\n').entries()) if (topOf.has(lines[i])) codes.set(topOf.get(lines[i]), `${codes.get(topOf.get(lines[i])) || ''}${line}\n`);
  return codes;
}

/** The blocks `now`, with those of `was` in the place of each that does the same. name: the file; project: the one that they are for, before: the one until now. */
function withOld(now, was, { name, project, before }) {
  const [nowCode, wasCode] = [codesOf(now, { project, name }), codesOf(was, { project: before, name })];
  const fresh = topBlocks(now).map((top) => ({ top, head: headOf(top), old: null, same: false }));
  const all = topBlocks(was).filter((top) => {
    if (isOff(top)) return true;
    const code = wasCode.get(top);
    const open = fresh.filter((one) => one.head === headOf(top) && !one.old);
    const same = code && open.find((one) => nowCode.has(one.top) && sameCode(nowCode.get(one.top), code, { project, name }));
    const one = same || open[0];
    if (one) Object.assign(one, { old: top, same: !!same });
    // (What does nothing was in no code, so nobody took it away.)
    return one || !code;
  });
  // (Where the old one stood. When it is taller now, what is under it makes room.)
  for (const { top, old } of fresh.filter((one) => one.old && !one.same)) {
    const more = Math.max(0, heightOf(top) - heightOf(old));
    const { x, y } = all.find(({ id }) => id === old.id);
    all.forEach((other, i) => {
      if (other.id === old.id) all[i] = placed(top, other);
      else if (other.y > y && Math.abs(other.x - x) < WIDE) all[i] = { ...other, y: other.y + more };
    });
  }
  for (const { top } of fresh.filter(({ old }) => !old)) all.push(placed(top, freePlace(savedWith(was, all))));
  return savedWith(was, all);
}

/**
 * A project as projectFrom gives it, with blocks wherever that can be: { project, things, asCode, left } as withBlocks says it. base: the project that the answer changes. What was code there
 * stays code.
 */
export function asBlocks(project, base = null) {
  const wasCode = (name) => base?.logic[name]?.use === 'code' && !!base.logic[name].text.trim();
  const names = Object.keys(project.logic).filter((name) => project.logic[name].use === 'code' && project.logic[name] !== base?.logic[name] && !wasCode(name));
  const made = withBlocks(project, names);
  if (!base) return made;
  const now = names.reduce((all, name) => {
    const was = base.logic[name]?.blocks;
    return was && all.logic[name].use === 'blocks' ? setLogic(all, name, { blocks: withOld(all.logic[name].blocks, was, { name, project: all, before: base }) }) : all;
  }, made.project);
  return { ...made, project: shared(now, base) };
}
