// What a value in code means: a node of acorn's tree as one of ours (tree.js says what those are). What is not said in another way is a `js`, with its parts.
import { KIT } from '../kitNames.js';
import { ANY, fieldOfType, listOf, NUMBER, typeOfData, YESNO } from '../types.js';
import { givenTo, isLastOf, kitCall, methodOf, plainCall } from './calls.js';
import { asNumber, call, cat, get, isCall, isLit, isList, isSure, isText, kindOf, lit, minus, none, not, number, numberOf, ofKit, plus, sameTree, test } from './nodes.js';

const methodOfNotes = (e) => (e.k === 'call' && e.fn.k === 'get' && e.fn.from.kit && e.fn.from.name === 'notes' ? e.fn.key.v : '');
const isFunction = (node) => /^(?:ArrowFunction|Function)Expression$/.test(node.type);
const MATHS = ['+', '-', '*', '/', '%', '**'];
const LESS = ['<', '<=', '>', '>='];
const SIGNS = new Map([...MATHS, ...LESS, '===', '!=='].map((sign) => [sign, sign]));
/** The same with the other side first. */
const TURNED = { '<': '>', '<=': '>=', '>': '<', '>=': '<=' };
/** What is so of 0 and not of a text that is no number, or the other way round. */
const TELLS = { '<': (v) => v > 0, '<=': (v) => v >= 0, '>': (v) => v < 0, '>=': (v) => v <= 0, '===': (v) => v === 0, '!==': (v) => v === 0, '==': (v) => v === 0, '!=': (v) => v === 0 };
/** What is asked with a yes or no: list.some((one) => …) */
const ASKS = ['filter', 'find', 'some', 'every', 'findIndex', 'findLast'];

/** Adds expr(node), fnOf(node, types) and js(node) to what the tree is read with. */
export function meansOf(c) {
  const { project } = c.world;
  const names = []; // what some names mean for a while
  c.expr = (n) => {
    const e = bare(n);
    return e.at || names.length ? e : { ...e, at: [n.start, n.end] };
  };
  /** Anything at all, with its parts. */
  c.js = (n) => {
    const bits = {};
    const of = [];
    for (const key in n) {
      const value = n[key];
      if (['type', 'start', 'end', 'raw'].includes(key) || (key === 'value' && !value?.type && n.type !== 'TemplateElement')) continue;
      if (key === 'regex' || (value && typeof value === 'object' && !value.type && !Array.isArray(value))) bits[key] = JSON.stringify(value, (k, v) => (typeof v === 'bigint' ? String(v) : v));
      else if (Array.isArray(value)) of.push({ k: 'js', type: key, bits: { length: value.length }, of: value.filter(Boolean).map(any) });
      else if (value?.type) of.push(any(value));
      else if (value !== undefined && key !== 'sourceType') bits[key] = value;
    }
    return { k: 'js', type: n.type, bits, of, t: ANY };
  };
  const any = (n) => {
    if (/Statement$|Declaration$/.test(n.type)) return { k: 'js', type: 'lines', bits: {}, of: [], body: c.stmts([n]), at: [n.start, n.end] };
    return /Expression$|^(?:Identifier|Literal|TemplateLiteral)$/.test(n.type) ? c.expr(n) : { ...c.js(n), at: [n.start, n.end] };
  };
  /** For what stands in the {…} of a text: these names stand for something else there, and nothing has a place in the code. */
  c.within = (map, fn) => {
    names.push(map);
    const e = fn();
    names.pop();
    return e;
  };

  /** Number(x) and +x. Of a text that is no number they make none, and number() makes 0: that is the same until somebody asks for it. other: what it is then. */
  c.numberFrom = (n, a, other) => {
    if (kindOf(a) === 'number' && isSure(a)) return a;
    return c.asksForNumbers || c.asked.has(placeOf(n)) ? { ...other, t: { ...ANY, told: true } } : { ...number(a), way: 'native', t: { ...NUMBER, loose: placeOf(n) } };
  };
  const placeOf = (n) => `${n.start}-${n.end}`;
  /** A small function, or what is given to something: types of what it gets. */
  c.fnOf = (n, types = [], asks = false) => {
    const params = n.params.map((p, i) => {
      if (p.type !== 'Identifier') return c.js(p);
      c.setType(c.of(p), types[i] || ANY);
      return { k: 'id', name: p.name, one: c.of(p), t: types[i] || ANY, first: true };
    });
    const fn = { k: 'fn', params, t: ANY, at: [n.start, n.end] };
    const isDone = n.body.type !== 'BlockStatement' && /^(?:Assignment|Update)Expression$/.test(n.body.type);
    if (n.body.type !== 'BlockStatement' && !isDone) return { ...fn, v: asks ? test(c.expr(n.body)) : c.expr(n.body), waits: c.waits(n.body) };
    const body = isDone ? c.stmts([{ type: 'ExpressionStatement', expression: n.body, start: n.body.start, end: n.body.end }]) : c.stmts(n.body.body);
    if (body.length === 1 && body[0].k === 'return' && body[0].v) return { ...fn, v: asks ? test(body[0].v) : body[0].v, waits: c.waits(n.body) };
    return { ...fn, body, waits: c.waits(n.body) };
  };
  /** A function of which nobody wants to know what it gives: its lines. */
  c.asLines = (fn) => {
    const { v, ...rest } = fn;
    return v ? { ...rest, body: [{ k: 'do', e: v, at: v.at }] } : fn;
  };

  function bare(n) {
    switch (n.type) {
      case 'Literal':
        return n.regex || n.bigint ? c.js(n) : lit(n.value);
      case 'TemplateLiteral':
        return cat(...n.quasis.flatMap((q, i) => [lit(q.value.cooked), ...(n.expressions[i] ? [c.expr(n.expressions[i])] : [])]));
      case 'Identifier':
        return nameOf(n);
      case 'ChainExpression': case 'ParenthesizedExpression':
        return c.expr(n.expression);
      case 'MemberExpression':
        return memberOf(n);
      case 'AwaitExpression': {
        const a = c.expr(n.argument);
        return { k: 'await', a, t: a.t };
      }
      case 'NewExpression':
        return { k: 'new', fn: c.expr(n.callee), args: n.arguments.map((a) => (isFunction(a) ? c.fnOf(a) : c.expr(a))), t: ANY };
      case 'ConditionalExpression':
        return choiceOf(test(c.expr(n.test)), c.expr(n.consequent), c.expr(n.alternate));
      case 'LogicalExpression':
        return eitherOf(n.operator, c.expr(n.left), c.expr(n.right));
      case 'UnaryExpression':
        return signed(n, c.expr(n.argument));
      case 'BinaryExpression':
        return n.left.type === 'PrivateIdentifier' ? c.js(n) : both(n, c.expr(n.left), c.expr(n.right));
      case 'ObjectExpression':
        if (n.properties.some((p) => p.type !== 'Property' || p.computed || p.kind !== 'init')) return c.js(n);
        return c.object(n.properties.map((p) => [String(p.key.name ?? p.key.value), isFunction(p.value) ? c.fnOf(p.value) : c.expr(p.value)]));
      case 'ArrayExpression': {
        if (n.elements.some((e) => !e)) return c.js(n);
        if (n.elements.length === 1 && n.elements[0].type === 'SpreadElement') {
          const a = c.expr(n.elements[0].argument);
          return { k: 'copy', a, t: isList(a) ? a.t : listOf() };
        }
        if (n.elements.some((e) => e.type === 'SpreadElement')) return { ...c.js(n), t: listOf() };
        const items = n.elements.map(c.expr);
        return { k: 'arr', items, t: listOf(items[0]?.t) };
      }
      case 'ArrowFunctionExpression': case 'FunctionExpression':
        return n.generator ? c.js(n) : c.fnOf(n);
      case 'CallExpression':
        return callOf(n);
      default:
        return c.js(n);
    }
  }
  c.object = (entries) => ({ k: 'obj', entries, t: { kind: 'thing', fields: Object.fromEntries(entries.map(([key, v]) => [key, v.t])) } });

  function nameOf(n) {
    const meant = names.at(-1)?.get(n.name);
    if (meant) return meant;
    const one = c.of(n);
    if (!one) {
      if (n.name === 'undefined') return lit(null);
      if (KIT.has(n.name)) return ofKit(n.name);
      return c.world.functions.has(n.name) ? { k: 'id', name: n.name, own: true, t: ANY } : { k: 'id', name: n.name, t: ANY };
    }
    if (one.kind === 'import') return one.source === './kit.js' ? ofKit(one.from) : { k: 'id', name: one.from, own: true, t: ANY };
    // (What stands at the top goes by its name.)
    return one.outer ? { k: 'id', name: one.name, own: true, t: ANY } : { k: 'id', name: one.name, one, t: c.typeOf(one), ...(one.node === n && { first: true }) };
  }
  function memberOf(n) {
    if (n.property.type === 'PrivateIdentifier' || n.object.type === 'Super') return c.js(n);
    const from = c.expr(n.object);
    const key = n.computed ? c.expr(n.property) : lit(n.property.name);
    const opt = n.optional || undefined;
    if (isLit(key, 'length')) {
      if (isList(from)) return call('count', [from]);
      if (isText(from)) return call('length', [from]);
    }
    if (from.kit && from.name === 'data' && key.k === 'lit') return get(from, key, typeOfData(project.data[key.v]), { opt });
    const maybe = from.t?.maybe || opt ? { maybe: true } : {};
    // (How many there are in all doesn't hang on how many are asked for.)
    if (isLit(key, 'total') && from.k === 'await' && methodOfNotes(from.a) === 'list' && from.a.args[0]?.k === 'obj') from.a = { ...from.a, args: [{ ...from.a.args[0], entries: from.a.args[0].entries.filter(([one]) => one !== 'limit') }] };
    if (key.k === 'lit' && typeof key.v === 'string') return get(from, key, { ...(fieldOfType(from.t, key.v) || ANY), ...maybe }, { opt });
    if (isLastOf(from, key)) return call('last', [from]);
    return get(from, key, { ...(from.t?.of || ANY), maybe: true }, { opt });
  }
  function callOf(n) {
    const callee = n.callee.type === 'ParenthesizedExpression' ? n.callee.expression : n.callee;
    if (callee.type === 'Super' || callee.type === 'Import') return c.js(n);
    if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier' && callee.object.type !== 'Super') {
      const from = c.expr(callee.object);
      const { name } = callee.property;
      const args = n.arguments.map((a) => (isFunction(a) ? c.fnOf(a, givenTo(from, name), ASKS.includes(name)) : argOf(a)));
      const made = methodOf(c, from, name, args);
      if (made.k !== 'call' || made.fn.k !== 'get') return made;
      return { ...made, fn: { ...made.fn, ...(callee.optional && { opt: true }) }, ...(n.optional && { opt: true }) };
    }
    const fn = c.expr(callee);
    const args = n.arguments.map((a) => (isFunction(a) ? c.fnOf(a) : argOf(a)));
    if (fn.kit && !args.some((a) => a.k === 'js' && a.type === 'SpreadElement')) return kitCall(c, fn.name, args);
    return fn.kit ? { k: 'call', fn, args, t: ANY } : plainCall(c, n, fn, args);
  }
  const argOf = (a) => (a.type === 'SpreadElement' ? { ...c.js(a), at: [a.start, a.end] } : c.expr(a));

  function choiceOf(is, a, b) {
    // (Nothing is divided by 0: what the writers ask for first.)
    if (isLit(b, 0) && a.k === 'bin' && (a.op === '/' || a.op === '%') && sameTree(is, test(a.b))) return { ...a, safe: true };
    const t = kindOf(a) === kindOf(b) ? a.t : kindOf(a) === 'nothing' ? { ...b.t, maybe: true } : kindOf(b) === 'nothing' ? { ...a.t, maybe: true } : ANY;
    return { k: 'cond', test: is, a, b, t };
  }
  function eitherOf(sign, a, b) {
    const t = kindOf(a) === kindOf(b) ? b.t : ANY;
    if (sign === '&&') return { k: 'and', a, b, t };
    if (sign === '??') return isSure(a) ? a : { k: 'soft', a, b, t };
    if (isSure(a) && ((isText(a) && isLit(b, '')) || kindOf(a) === 'list' || kindOf(a) === 'thing')) return a;
    return { k: 'or', a, b, t };
  }
  function signed(n, a) {
    if (n.operator === '!') {
      const is = test(a);
      return is.k === 'not' && kindOf(is.a) !== 'yesno' ? { k: 'not', a: is, t: YESNO } : not(is);
    }
    if (n.operator === '-') return minus(asNumber(a));
    return n.operator === '+' ? c.numberFrom(n, a, c.js(n)) : c.js(n);
  }
  /** Whether this comparison shows that one side is no number at all. */
  function asksFor(operator, e, other) {
    const at = e.t?.loose;
    if (at == null || !TELLS[operator] || (typeof other.v === 'number' && !TELLS[operator](other.v))) return;
    c.ask(at);
  }
  function both(n, a, b) {
    asksFor(n.operator, a, b);
    asksFor(TURNED[n.operator] || n.operator, b, a);
    const isSame = n.operator === '==' || n.operator === '===';
    const isOther = n.operator === '!=' || n.operator === '!==';
    if (isSame || isOther) {
      const so = (e) => (isSame ? e : not(e));
      for (const [x, y] of [[a, b], [b, a]]) {
        if (isLit(x, null)) return so(none(y));
        if (x.k === 'lit' && typeof x.v === 'boolean' && kindOf(y) === 'yesno') return so(x.v ? y : not(y));
        if (isLit(x, 0) && (isCall(y, 'count') || isCall(y, 'length'))) return so(call('empty', [y.args[0]]));
      }
      // (== takes '5' for 5.)
      if (n.operator.length === 2 && !(isSure(a) && isSure(b) && kindOf(a) === kindOf(b))) return c.js(n);
      return so({ k: 'bin', op: '===', a: fit(a, b), b: fit(b, a), t: YESNO });
    }
    const { operator } = n;
    if (!SIGNS.has(operator)) return c.js(n);
    if (isCall(a, 'count') || isCall(a, 'length')) {
      if ((operator === '>' && isLit(b, 0)) || (operator === '>=' && isLit(b, 1))) return not(call('empty', [a.args[0]]));
      if (operator === '<' && isLit(b, 1)) return call('empty', [a.args[0]]);
    }
    if (LESS.includes(operator)) return { k: 'bin', op: operator, a: fit(a, b), b: fit(b, a), t: YESNO };
    if (operator === '+') {
      if (isText(a) || isText(b) || a.k === 'words' || b.k === 'words') return cat(a, b);
      // (Nobody knows whether these are added or put one after the other.)
      if (kindOf(a) !== 'number' && kindOf(b) !== 'number') return { k: 'bin', op: 'either +', a, b, t: ANY };
    }
    // (And what is made of one that may be none may be none, too.)
    if (c.asked.has(placeOf(n))) return { k: 'bin', op: operator, a, b, t: NUMBER };
    const isTold = [a, b].some((e) => (isCall(e, 'number') ? e.args[0] : e).t?.told);
    const t = isTold ? { ...NUMBER, loose: placeOf(n) } : numberOf(a, b);
    if ((operator === '+' || operator === '-') && b.k === 'lit' && typeof b.v === 'number' && kindOf(a) === 'number') return a.k === 'bin' ? plus(a, operator === '+' ? b.v : -b.v) : { k: 'bin', op: operator, a: asNumber(a), b, t };
    return { k: 'bin', op: operator, a: asNumber(a), b: asNumber(b), t };
  }
  /** What is compared with a number may be made one. */
  const fit = (e, other) => (kindOf(other) === 'number' ? asNumber(e) : e);
}
