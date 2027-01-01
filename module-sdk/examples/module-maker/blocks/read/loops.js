// What repeats: for, for … of, while and list.forEach() as ours, and whether what a loop goes by stays the same while it goes.
import { ANY, NUMBER } from '../types.js';
import { each, isCall, isId, isLit, kindOf, methodOf, path, plus, sameTree, some, test, uses } from './nodes.js';

const IN_PLACE = /^(?:push|pop|shift|unshift|splice|sort|reverse|fill)$/;
/** Whether what stands under this path, or what it is in, gets another value in these lines. */
const isSet = (lines, at) => some(lines, (x) => {
  const to = x.k === 'set' ? path(x.to) : x.k === 'cut' ? path(x.list) : null;
  return (to && (at === to || at.startsWith(`${to}.`))) || (isCall(x, 'reset') && at.startsWith(`data.${x.args[0]?.v}`)) || (x.k === 'js' && x.type === 'AssignmentExpression');
});
/** Whether a list is changed itself in these lines, and not only put in the place of another. */
const isChanged = (lines, at) => some(lines, (x) => IN_PLACE.test(methodOf(x) || '') && path(x.fn.from) === at);
/** Whether something else may happen meanwhile: they wait, or call something that nobody knows. */
const isOpen = (lines) => some(lines, (x) => x.k === 'await' || (x.k === 'call' && x.fn.k === 'id' && !x.fn.kit));

/** Whether a number stays the same while these lines run. */
function stays(e, lines) {
  let fine = true;
  each(e, (x) => {
    if (x.k === 'call' && !x.fn.kit) fine = false;
    const at = path(x);
    if (!at || (x.k === 'id' && !x.one)) return undefined;
    if (isSet(lines, at) || isChanged(lines, at) || (at.startsWith('data.') && isOpen(lines))) fine = false;
    return false;
  });
  return fine;
}

/** Adds loop(node) and forEach(list, fn) to what the tree is read with. */
export function loopsOf(c) {
  const body = (n, list) => {
    c.repeats++;
    if (list) c.goes.push(path(list));
    const lines = c.block(n);
    if (list) c.goes.pop();
    c.repeats--;
    return lines;
  };
  /** For each of a list. copy: it goes through a copy of it, and that matters. */
  function eachOf(one, name, list, lines) {
    const isCopy = list.k === 'copy';
    let from = isCopy ? list.a : list;
    if ((from.k === 'or' || from.k === 'soft') && from.b.k === 'arr' && !from.b.items.length) from = { ...from, k: 'or', extra: true };
    const at = path(from.extra ? from.a : from);
    const changed = !!at && isChanged(lines, at);
    return { k: 'each', one, name, list: from, body: lines, ...(isCopy && (changed || isOpen(lines) || (at && isSet(lines, at))) && { copy: changed ? 'needed' : 'careful' }) };
  }
  c.forEach = (list, fn) => {
    const [param] = fn.params;
    if (fn.params.length !== 1 || !param.one || fn.waits) return null;
    const lines = c.asLines(fn).body;
    const going = nextInstead(lines);
    return going && eachOf(param.one, param.name, list, going);
  };
  /** In a small function, return ends it for this one: in a loop that is continue. Where that would be another loop, null. */
  function nextInstead(lines, deep = false) {
    const all = [];
    for (const line of lines) {
      if (line.k === 'return') {
        if (deep || line.v) return null;
        all.push({ ...line, k: 'leave', how: 'continue', v: undefined });
      } else if (['each', 'times', 'count', 'while', 'js'].includes(line.k)) {
        if (!nextInstead(line.body || [], true) || (line.k === 'js' && some(line, (x) => x.k === 'return' || x.type === 'ReturnStatement'))) return null;
        all.push(line);
      } else if (line.k === 'if') {
        const parts = line.parts.map((p) => ({ ...p, body: nextInstead(p.body, deep) }));
        const last = nextInstead(line.last, deep);
        if (!last || parts.some((p) => !p.body)) return null;
        all.push({ ...line, parts, last });
      } else if (line.k === 'try') {
        const [inner, other] = [nextInstead(line.body, deep), nextInstead(line.other, deep)];
        if (!inner || !other) return null;
        all.push({ ...line, body: inner, other });
      } else all.push(line);
    }
    return all;
  }

  c.loop = (n) => {
    if (n.type === 'WhileStatement') return { k: 'while', test: test(c.expr(n.test)), body: body(n.body) };
    if (n.type === 'ForOfStatement') {
      if (n.await || n.left.type !== 'VariableDeclaration' || n.left.declarations[0].id.type !== 'Identifier') return null;
      const list = c.expr(n.right);
      const { id } = n.left.declarations[0];
      c.setType(c.of(id), list.t?.of || ANY);
      return eachOf(c.of(id), id.name, list, body(n.body, list));
    }
    return counted(n);
  };
  /** for (let i = 0; i < 5; i++) */
  function counted(n) {
    const d = n.init?.type === 'VariableDeclaration' && n.init.declarations.length === 1 && n.init.declarations[0].id.type === 'Identifier' ? n.init.declarations[0] : null;
    if (!d?.init || n.test?.type !== 'BinaryExpression' || !n.update) return null;
    const one = c.of(d.id);
    c.setType(one, NUMBER);
    const from = c.expr(d.init);
    const until = c.expr(n.test);
    const [step] = c.act(n.update);
    if (until.k !== 'bin' || !isId(until.a, one) || step?.k !== 'set' || step.op !== '+=' || !isId(step.to, one) || Math.abs(step.v.v) !== 1 || kindOf(from) !== 'number') return null;
    const down = step.v.v < 0;
    const more = down ? { '>=': 0, '>': 1 }[until.op] : { '<=': 0, '<': -1 }[until.op];
    const lines = body(n.body);
    if (more === undefined || some(lines, (x) => x.k === 'set' && isId(x.to, one)) || uses(until.b, one) || !stays(until.b, lines)) return null;
    const list = !down && isLit(from, 0) && more === -1 && throughList(until.b, one, lines);
    if (list) return list;
    const to = plus(until.b, more);
    if (!down && !uses(lines, one) && typeof from.v === 'number') return { k: 'times', n: plus(to, 1 - from.v), body: lines };
    return { k: 'count', one, name: d.id.name, from, to, ...(down && { down }), body: lines };
  }
  /** for (let i = 0; i < books.length; i++) { const book = books[i]; … }, where i is good for nothing else. */
  function throughList(most, i, [first, ...rest]) {
    const list = isCall(most, 'count') && most.args[0];
    const at = list && path(list);
    if (!at || first?.k !== 'let' || first.one.sets || first.v?.k !== 'get' || !isId(first.v.key, i) || !sameTree(first.v.from, list) || uses(rest, i) || isSet(rest, at) || isChanged(rest, at)) return null;
    return eachOf(first.one, first.name, list, rest);
  }
}
