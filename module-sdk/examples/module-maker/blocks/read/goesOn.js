// Which functions of the person's own go on for a while: those that wait for some time to pass, as one does that counts down. What only asks or saves something is soon done.
import { parse, walk } from '../../code/parse.js';
import { codeOf } from '../../model/logic.js';

const TIME = /^(?:setTimeout|setInterval|requestAnimationFrame)$/;
const isFunction = (node) => /Function/.test(node?.type);

/** name -> what a function at the top of this code does: { waits: whether it lets time pass, calls: the names in it } */
function functionsIn(code) {
  const found = [];
  for (const statement of parse(code).tree?.body || []) {
    const node = statement.declaration || statement;
    const one = node.type === 'VariableDeclaration' ? node.declarations[0] : node;
    const fn = one.init || one;
    if (!isFunction(fn) || !one.id) continue;
    const names = new Set();
    walk(fn, (inner) => void (inner.type === 'Identifier' && names.add(inner.name)));
    found.push([one.id.name, { waits: [...names].some((name) => TIME.test(name)), calls: names }]);
  }
  return found;
}

/** (name) => whether that function may go on for a while. code: that of the file, project and name: as for blocksFrom. One that isn't known may. */
export function goesOnIn(code, { project, name }) {
  let all = null;
  const look = (one, seen) => {
    const fn = all.get(one);
    return fn.waits || [...fn.calls].some((other) => all.has(other) && !seen.has(other) && look(other, seen.add(other)));
  };
  return (one) => {
    all ||= new Map([...(name === 'shared' ? [] : functionsIn(codeOf(project, 'shared').code)), ...functionsIn(code)]);
    return !all.has(one) || look(one, new Set([one]));
  };
}
