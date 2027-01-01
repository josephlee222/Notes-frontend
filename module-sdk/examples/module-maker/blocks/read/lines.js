// What the lines of code do: statements of acorn's tree as ours (tree.js says what those are). Loops are in loops.js.
import { walk } from '../../code/parse.js';
import { KINDS } from '../../model/catalogue.js';
import { loopsOf } from './loops.js';
import { asNumber, call, get, isCall, isData, isId, isLit, isPure, kindOf, lit, methodOf, minus, not, path, sameTree, test, uses } from './nodes.js';

const MATHS = new Set(['+=', '-=', '*=', '/=', '%=', '**=']);

/** What a field of this kind is at first. */
export function startOf(kind) {
  const start = KINDS.find((one) => one.kind === kind)?.start ?? '';
  return Array.isArray(start) ? { k: 'arr', items: [], t: { kind: 'list' } } : lit(start);
}

/** Adds stmts(nodes), bodyOf(fn) and what they need to what the tree is read with. */
export function linesOf(c) {
  const { project } = c.world;
  c.repeats = 0; // how many loops there are around this
  c.goes = []; // the lists that are gone through now
  loopsOf(c);
  /** Statements as ours. One may become several: these say so with the same `many`. */
  c.stmts = (nodes) => nodes.flatMap((n) => placed(made(n), n));
  const placed = (lines, n) => {
    if (lines.length === 1 || n.type === 'BlockStatement') return lines.map((line) => (line.at ? line : { ...line, at: [n.start, n.end] }));
    const many = {};
    return lines.map((line) => ({ ...line, at: [n.start, n.end], many }));
  };
  c.block = (n) => (n ? asked(c.stmts(n.type === 'BlockStatement' ? n.body : [n])) : []);

  /** What a function at the top of the file does. gives: whether somebody waits for what comes out of it. */
  c.bodyOf = (fn, gives) => {
    c.gives = gives;
    c.kept = keptIn(fn);
    const { body } = fn;
    if (body.type === 'BlockStatement') return asked(c.stmts(body.body), true);
    const at = [body.start, body.end];
    return gives ? [{ k: 'return', v: c.expr(body), at }] : placed(act(body).map(handed), body);
  };
  /** What is given back is waited for by whoever runs it, as if it said await. */
  const handed = (line) => (line.k === 'do' ? { ...line, handed: true } : line);
  /** The lists of the data that are kept under another name in here: what changes one in place changes that one, too. */
  function keptIn(fn) {
    const all = new Set();
    walk(fn, (n) => {
      const init = n.type === 'VariableDeclarator' ? n.init : n.type === 'AssignmentExpression' ? n.right : null;
      if (init?.type === 'MemberExpression' && init.object.name === 'data' && !init.computed) all.add(`data.${init.property.name}`);
    });
    return all;
  }
  /** Whether nothing else knows this list as it is now. */
  const isFree = (list) => isData(list) && !c.kept.has(path(list)) && !c.goes.includes(path(list));

  function made(n) {
    switch (n.type) {
      case 'EmptyStatement': return [];
      case 'BlockStatement': return c.stmts(n.body);
      case 'ExpressionStatement': return act(n.expression);
      case 'VariableDeclaration': return n.declarations.flatMap(keep);
      case 'IfStatement': return [choice(n)];
      case 'ReturnStatement': {
        const v = n.argument ? c.expr(n.argument) : null;
        if (c.gives || !v) return [{ k: 'return', v }];
        // (Nobody takes what a handler gives back.)
        return [...(isPure(v) ? [] : act(n.argument).map(handed)), { k: 'return', v: null }];
      }
      case 'TryStatement':
        if (n.finalizer || (n.handler.param && n.handler.param.type !== 'Identifier')) return [c.js(n)];
        return [{ k: 'try', body: c.block(n.block), name: n.handler.param?.name, one: n.handler.param ? c.of(n.handler.param) : null, other: c.block(n.handler.body) }];
      case 'BreakStatement': case 'ContinueStatement':
        return n.label ? [c.js(n)] : [{ k: 'leave', how: n.type === 'BreakStatement' ? 'break' : 'continue' }];
      case 'ForOfStatement': case 'ForStatement': case 'WhileStatement':
        return [c.loop(n) || c.js(n)];
      default:
        return [c.js(n)];
    }
  }
  function choice(n) {
    const parts = [];
    let last = n;
    while (last?.type === 'IfStatement') {
      parts.push({ test: test(c.expr(last.test)), body: c.block(last.consequent) });
      last = last.alternate?.type === 'BlockStatement' && last.alternate.body.length === 1 && last.alternate.body[0].type === 'IfStatement' ? last.alternate.body[0] : last.alternate;
    }
    return { k: 'if', parts, last: c.block(last) };
  }

  /** What is done by working something out: a = 1, list.push(a), ready && go('main') */
  function act(x) {
    switch (x.type) {
      case 'ParenthesizedExpression': case 'ChainExpression':
        return act(x.expression);
      case 'UpdateExpression':
        return [{ k: 'set', op: '+=', to: target(x.argument), v: lit(x.operator === '++' ? 1 : -1) }];
      case 'AssignmentExpression':
        return give(x);
      case 'SequenceExpression':
        return x.expressions.flatMap(act);
      case 'UnaryExpression':
        return x.operator === 'void' ? act(x.argument) : [{ k: 'do', e: c.expr(x) }];
      case 'LogicalExpression':
        if (x.operator === '??') break;
        return [{ k: 'if', parts: [{ test: test(x.operator === '&&' ? c.expr(x.left) : not(test(c.expr(x.left)))), body: within(x.right) }], last: [] }];
      case 'ConditionalExpression':
        return [{ k: 'if', parts: [{ test: test(c.expr(x.test)), body: within(x.consequent) }], last: within(x.alternate) }];
      case 'CallExpression':
        return ask(x);
      default:
    }
    return [{ k: 'do', e: c.expr(x) }];
  }
  c.act = act;
  const within = (x) => placed(act(x), x);
  /** What is set: not how many there are, where code sets the length of a list. */
  function target(x) {
    if (x.type !== 'MemberExpression') return c.expr(x);
    const e = c.expr(x);
    return e.k === 'get' ? e : get(c.expr(x.object), x.computed ? c.expr(x.property) : lit(x.property.name));
  }
  function give(x) {
    const to = /^(?:Identifier|MemberExpression)$/.test(x.left.type) ? target(x.left) : null;
    if (!to || (x.operator !== '=' && !MATHS.has(x.operator))) return [{ k: 'do', e: { ...c.js(x), at: [x.start, x.end] } }];
    const { right } = x;
    if (x.operator === '=' && isFree(to) && right.type === 'ArrayExpression' && right.elements.length === 2 && right.elements[0]?.type === 'SpreadElement' && right.elements[1] && right.elements[1].type !== 'SpreadElement' && sameTree(c.expr(right.elements[0].argument), to)) return push(to, c.expr(right.elements[1]));
    const v = x.operator === '=' ? c.expr(right) : c.expr({ type: 'BinaryExpression', operator: x.operator.slice(0, -1), left: x.left, right, start: x.start, end: x.end });
    if (to.one) c.setType(to.one, v.t);
    return [cut(to, v) || settled(to, v)];
  }
  /** x = x + 1 is x += 1. */
  function settled(to, v) {
    if (v.k === 'bin' && ['+', '-', 'either +'].includes(v.op) && sameTree(v.a, to)) return { k: 'set', op: '+=', to, v: v.op === '-' ? minus(asNumber(v.b)) : v.op === '+' ? asNumber(v.b) : v.b };
    return { k: 'set', op: '=', to, v: kindOf(to) === 'number' ? asNumber(v) : v };
  }
  /** list = list.filter((_, i) => i !== at), and list.splice(at, 1): without the one at this place. */
  function cut(to, v) {
    const fn = methodOf(v) === 'filter' && sameTree(v.fn.from, to) && isFree(to) && v.args[0];
    if (fn?.k !== 'fn' || fn.params.length !== 2 || fn.v?.k !== 'bin' || fn.v.op !== '!==') return null;
    const [one, i] = fn.params.map((p) => p.one);
    const { a, b } = fn.v;
    const at = isId(a, i) ? b : isId(b, i) ? a : null;
    return at && !uses(at, i) && !uses(at, one) ? { k: 'cut', list: to, n: asNumber(at) } : null;
  }
  /** A place that is there: written out, or what comes with the thing that was pressed. */
  const isPlace = (e) => (e.k === 'lit' ? Number.isInteger(e.v) && e.v >= 0 : e.k === 'id' && e.one?.kind === 'param' && e.name === 'index');

  /** A new thing in a list: with all fields that it will have, and no id, which comes by itself. */
  function push(list, v) {
    const fields = isData(list) && project.data[list.key.v]?.kind === 'records' ? project.data[list.key.v].fields || {} : null;
    const kindOfField = (key) => (typeof fields[key] === 'string' ? fields[key] : fields[key]?.kind);
    let whole = v;
    if (fields && v.k === 'obj') {
      const given = v.entries.filter(([key, is]) => !(key === 'id' && isCall(is, 'newId'))).map(([key, is]) => [key, kindOfField(key) === 'number' ? asNumber(is) : is]);
      const rest = Object.keys(fields).filter((key) => !given.some(([one]) => one === key)).map((key) => [key, startOf(kindOfField(key))]);
      whole = { ...c.object([...given, ...rest]), at: v.at };
    }
    return [{ k: 'do', e: { k: 'call', fn: get(list, lit('push')), args: [whole], t: { kind: 'number' } } }];
  }

  function ask(x) {
    const e = c.expr(x);
    const name = methodOf(e);
    const from = e.fn?.from;
    const [a, b] = e.args || [];
    if (name === 'push' && e.args.length === 1 && a.type !== 'SpreadElement') return push(from, a);
    if (name === 'splice' && e.args.length === 2 && isLit(b, 1) && isFree(from) && isPlace(a)) return [{ k: 'cut', list: from, n: a }];
    if (name === 'forEach' && a?.k === 'fn') {
      const loop = c.forEach(from, a);
      if (loop) return [loop];
    }
    if (name === 'set' && isCall(from, 'part') && a?.k === 'obj' && a.entries.length > 1) return a.entries.map((entry) => ({ k: 'do', e: { ...e, args: [c.object([entry])] } }));
    // Object.assign(book, { title, pages })
    if (name === 'assign' && from.k === 'id' && from.name === 'Object' && !from.one && e.args.length === 2 && b.k === 'obj' && path(a) && !b.entries.some(([, v]) => uses(v, a.one))) return b.entries.map(([key, v]) => settled(get(a, lit(key), a.t?.fields?.[key]), v));
    return [{ k: 'do', e }];
  }

  /** const a = …, and const { title } = …, which is several. */
  function keep(d) {
    const { id, init } = d;
    if (id.type === 'Identifier') {
      // (What gets its value later is made here only for what comes after it. In a loop it is empty again each time.)
      if (!init && c.repeats) return [{ k: 'let', name: id.name, one: c.of(id), v: null }];
      if (!init) {
        c.of(id).late = true;
        return [];
      }
      const v = c.expr(init);
      c.setType(c.of(id), v.t);
      return [{ k: 'let', name: id.name, one: c.of(id), v }];
    }
    const lets = (pairs) => pairs.map(([node, key]) => {
      const from = c.expr(init);
      const field = typeof key === 'number' ? { ...(from.t?.of || { kind: 'any' }), maybe: true } : from.t?.fields?.[key] || { kind: 'any' };
      c.setType(c.of(node), field);
      return { k: 'let', name: node.name, one: c.of(node), v: get(from, lit(key), field) };
    });
    if (id.type === 'ArrayPattern' && id.elements.length === 1 && id.elements[0]?.type === 'Identifier') return lets([[id.elements[0], 0]]);
    const isSimple = id.type === 'ObjectPattern' && id.properties.every((p) => p.type === 'Property' && !p.computed && p.value.type === 'Identifier') && init;
    if (isSimple && (id.properties.length === 1 || path(c.expr(init)))) return lets(id.properties.map((p) => [p.value, p.key.name ?? p.key.value]));
    return [c.js({ type: 'VariableDeclaration', declarations: [d] })];
  }
  /**
   * What hangs on the answer to a question is inside if (answer) { … }, in all ways to write it: the rest after if (!answer) return; (only where that is the end of it all), and
   * if (choice === 'Small') … else if (choice === 'Large') …, where nothing is done without an answer.
   */
  function asked(lines, isAll) {
    const i = lines.findIndex((line, n) => {
      const is = line.k === 'let' && line.v?.k === 'await' && isCall(line.v.a, 'ask', 'choose');
      return is && ((isAll && n + 2 < lines.length && isNo(lines[n + 1], line.one)) || isAbout(lines[n + 1], line.one));
    });
    if (i < 0) return lines;
    const [{ name, one, v }, next, ...rest] = lines.slice(i);
    const isEnd = isNo(next, one);
    const body = isEnd ? asked(rest, isAll) : [next];
    const answer = { k: 'id', name, one, t: v.t };
    return [...lines.slice(0, i + 1), { k: 'if', parts: [{ test: not(call('empty', [answer])), body }], last: [], at: [next.at[0], body.at(-1).at[1]] }, ...(isEnd ? [] : asked(rest, isAll))];
  }
  const isNo = (line, one) => {
    if (line?.k !== 'if' || line.parts.length > 1 || line.last.length) return false;
    const [{ test: is, body }] = line.parts;
    return isCall(is, 'empty') && isId(is.args[0], one) && body.length === 1 && body[0].k === 'return' && !body[0].v;
  };
  const isAbout = (line, one) => line?.k === 'if' && !line.last.length && line.parts.every(({ test: is }) => is.k === 'bin' && is.op === '===' && isId(is.a, one) && typeof is.b.v === 'string' && is.b.v);
}
