// The names that people give in blocks ("keep … as total"): where the code makes each one, and where it only changes it. Blocks know nothing of scopes, JavaScript does.
import { holes, namesIn } from '../../made/expr.js';
import { argsOf, blockOf } from '../catalogue.js';

/** Blocks that give a name to what is inside them: the room where it is known. */
export const GIVES = { for_each: 'DO', count_up: 'DO', ask_text: 'DO', choose: 'DO', filter: 'TEST' };
const WORD = /[\p{L}_$][\p{L}\p{N}_$]*/gu;
/** The names that a block itself asks for, in its fields. */
function asksFor({ type, fields = {} }) {
  if (type === 'name') return [fields.USE];
  if (type === 'sum') return namesIn(fields.SUM);
  if (type === 'code' || type === 'code_value') return String(fields.CODE ?? '').match(WORD) || [];
  return [fields.TEXT, fields.ONE].filter((text) => typeof text === 'string').flatMap((text) => holes(text).flatMap(namesIn));
}
export const isOff = (block) => block.enabled === false || block.disabledReasons?.length > 0;

/**
 * For the blocks of a handler: { how: block -> 'const', 'let' or 'set', top: names to make at its very top, loops: blocks whose own name is changed inside }.
 * given: the names that there are from the start.
 */
export function planNames(first, given = []) {
  const all = new Map(); // name -> [{ path, id }] in the order of the blocks; id: of a block that gives it a value
  const how = new Map();
  const loops = new Set();
  const meet = (name, path, bound, id) => {
    if (bound.has(name)) {
      if (id) how.set(id, 'set');
      if (id && bound.get(name)) loops.add(bound.get(name));
    } else all.set(name, [...(all.get(name) || []), { path, id }]);
  };
  function look(block, path, bound) {
    if (!block || isOff(block)) return;
    asksFor(block).forEach((name) => name && meet(name, path, bound));
    const inner = GIVES[block.type];
    for (const { input, body } of argsOf(blockOf(block.type) || {}).concat(grown(block))) {
      const key = input || body;
      if (!key) continue;
      const first = block.inputs?.[key]?.block || block.inputs?.[key]?.shadow;
      const names = key === inner ? new Map(bound).set(block.fields?.VAR, block.id) : bound;
      if (body) stack(first, `${path}${block.id}:${key}/`, names);
      else look(first, path, names);
    }
    if (block.type === 'remember') meet(block.fields?.VAR ?? 'result', path, bound, block.id);
  }
  function stack(block, path, bound) {
    for (; block; block = block.next?.block) look(block, path, bound);
  }
  stack(first, '/', new Map(given.map((name) => [name, null])));
  const top = [];
  for (const [name, [start, ...rest]] of all) {
    const makes = [start, ...rest].filter((one) => one.id);
    if (!makes.length) continue;
    const here = start.id && rest.every((one) => one.path.startsWith(start.path));
    if (!here) top.push(name);
    makes.forEach(({ id }, i) => how.set(id, here && !i ? (makes.length > 1 ? 'let' : 'const') : 'set'));
  }
  return { how, top, loops };
}
/** The rooms that a block has besides those of the catalogue: it grew them. */
const grown = (block) => {
  const known = new Set(argsOf(blockOf(block.type) || {}).map((a) => a.input || a.body));
  return Object.keys(block.inputs || {}).filter((key) => !known.has(key)).map((key) => (/^(?:DO\d+|ELSE)$/.test(key) ? { body: key } : { input: key }));
};
