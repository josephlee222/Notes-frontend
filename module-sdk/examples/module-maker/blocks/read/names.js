// Code with the names that blocks have: (book) => book.title becomes (item) => item.title, and where a screen got something it is given().title. It is done on the text, so that
// what stays code has these names too. No line is added or taken away, so a place in it is still a place in what the person wrote.
import { lineAt, parse, walk } from '../../code/parse.js';
import { namesIn } from '../../code/scope.js';
import { freeName, isName } from '../../model/names.js';
import { ownName } from '../write/writer.js';
import { fixedIn, inLine, isMany } from './fixed.js';
import { headless, headOf } from './heads.js';
import { scopesOf } from './scopes.js';

const OURS = { './kit.js': true, './shared.js': true };
/** What changes a list or a thing in place. */
const CHANGES = /^(?:push|pop|shift|unshift|splice|sort|reverse|fill|copyWithin)$/;
const isFunction = (node) => /^(?:ArrowFunction|Function)/.test(node?.type);

const isKey = (key) => typeof key === 'string' && /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key);

/**
 * { code, tops: [{ line, name: of a function, head: of what runs when something happens }] } or { why, line, given }: why it can't be blocks. file: a screen or 'shared'.
 */
export function withBlockNames(code, file) {
  const { tree, error } = parse(code);
  if (error) return { why: 'syntax', line: lineAt(code, error.pos).line, given: {} };
  const no = (why, node, given = {}) => ({ why, line: lineAt(code, node.start).line, given });
  const { of, made } = scopesOf(tree);
  const edits = [];
  const change = (from, to, text) => edits.push([from, to, text]);
  const parentOf = new Map();
  walk(tree, (node, parents) => void parentOf.set(node, parents.at(-1)));

  /** In the place of a name something else, also where { title } stands for { title: title }. */
  const say = (node, text) => {
    let up = parentOf.get(node);
    if (up?.type === 'AssignmentPattern' && up.left === node) up = parentOf.get(up);
    change(node.start, node.end, up?.type === 'Property' && up.shorthand ? `${node.name}: ${text}` : text);
  };
  const everywhere = (one, text) => [one.node, ...one.uses].forEach((node) => say(node, text));

  // ---- What stands at the top
  const tops = [];
  const fixed = []; // const GOAL = 8: every function that uses it gets it
  for (const node of tree.body) {
    if (node.type === 'EmptyStatement' || node.directive) {
      if (node.directive) change(node.start, node.end, '');
      continue;
    }
    if (node.type === 'ImportDeclaration') {
      if (!Object.hasOwn(OURS, node.source.value) || !node.specifiers.length || node.specifiers.some((s) => s.type !== 'ImportSpecifier')) return no('import', node, { file: node.source.value });
      continue;
    }
    const inner = node.type === 'ExportNamedDeclaration' && node.declaration ? node.declaration : node;
    const one = inner.type === 'VariableDeclaration' && inner.declarations.length === 1 && inner.declarations[0].id.type === 'Identifier' ? inner.declarations[0] : null;
    const fn = inner.type === 'FunctionDeclaration' ? inner : isFunction(one?.init) && !of.get(one.id).sets ? one.init : null;
    if (fn) {
      if (fn.generator) return no('top', node);
      const named = of.get(one ? one.id : inner.id);
      tops.push({ node, fn, named });
      continue;
    }
    const head = headOf(node, file);
    if (head) {
      tops.push({ node, head, fn: head.fn });
      continue;
    }
    if (inner.type !== 'VariableDeclaration' || !inner.declarations.every((d) => d.id.type === 'Identifier' && fixedIn(d.init) && !isChanged(of.get(d.id)))) {
      const { why = 'top', given } = headless(node) || {};
      return no(why, node, given);
    }
    for (const d of inner.declarations) fixed.push({ named: of.get(d.id), ...fixedIn(d.init) });
    change(node.start, node.end, code.slice(node.start, node.end).replace(/[^\n]/g, ''));
  }
  function isChanged(named) {
    return named.sets > 0 || named.uses.some((use) => {
      let at = use;
      let up = parentOf.get(at);
      while (up?.type === 'MemberExpression' && up.object === at) [at, up] = [up, parentOf.get(up)];
      if (up?.type === 'AssignmentExpression' && up.left === at) return at !== use;
      return up?.type === 'UpdateExpression' || (up?.type === 'CallExpression' && up.callee === at && CHANGES.test(at.property?.name)) || (up?.type === 'UnaryExpression' && up.operator === 'delete');
    });
  }

  // ---- The names that everything in the file shares
  for (const one of made) if (one.kind === 'import' && one.name !== one.from) one.uses.forEach((node) => say(node, one.from));
  const functions = new Set();
  for (const { node, named } of tops) {
    if (!named) continue;
    const good = ownName(named.name, 'myBlock');
    if (good !== named.name || !isName(named.name)) {
      // (Other files know it by its name.)
      if (file === 'shared' || node.type === 'ExportNamedDeclaration') return no('twice', node, { name: named.name });
      const free = freeName(named.name, made.map((one) => one.name));
      everywhere(named, free);
      functions.add((named.name = free));
    } else functions.add(named.name);
  }
  const shared = new Set(made.filter((one) => one.source === './shared.js').map((one) => one.from));
  for (const { named, value } of fixed) {
    if (!isMany(value)) named.uses.forEach((node) => say(node, value < 0 ? `(${inLine(value)})` : inLine(value)));
  }

  // ---- The names in each of them
  for (const top of tops) {
    const wrong = inside(top);
    if (wrong) return wrong;
  }
  function inside(top) {
    const { node, head } = top;
    let { fn } = top;
    const mine = (one) => one.top === node && !one.outer;
    const from = head ? head.names : [];
    const taken = new Set([...functions, ...shared, ...from, ...(head?.asked ? [head.asked.slice(0, -2)] : [])]);
    const start = []; // what has to be said first in it: functions, as names may still become others
    // (A name that there isn't would be one of these in blocks.)
    const lost = [...of].find(([use, one]) => !one && from.includes(use.name) && use.start >= node.start && use.end <= node.end);
    if (lost) return no('head', lost[0]);
    for (const { named, value } of fixed) {
      if (!isMany(value) || !named.uses.some((use) => use.start >= node.start && use.end <= node.end)) continue;
      const name = isName(named.name) && !taken.has(named.name) && !made.some((one) => mine(one) && one.name === named.name) ? named.name : freeName(named.name, [...taken, ...made.map((one) => one.name)]);
      if (name !== named.name) named.uses.filter((use) => use.start >= node.start && use.end <= node.end).forEach((use) => say(use, name));
      taken.add(name);
      start.push(() => `const ${name} = ${inLine(value)};`);
    }
    if (head && !isFunction(fn)) {
      // when.pressed('add', addBook): the function gets what the handler would.
      if (fn.type !== 'Identifier') return no('head', node);
      const its = of.get(fn) && tops.find(({ named }) => named === of.get(fn));
      const given = (its ? its.fn.params : []).map((_, i) => from[i] ?? (i ? null : head.asked)).slice(0, its?.fn.params.length);
      if (given.includes(undefined) || given.includes(null)) return no('head', node);
      const name = its ? its.named.name : of.get(fn)?.from || fn.name;
      change(fn.start, fn.end, `(${from.slice(0, given.filter((one) => from.includes(one)).length).join(', ')}) => ${name}(${given.map((one) => (one === '_' ? head.asked : one)).join(', ')})`);
      return null;
    }
    if (fn.generator) return no('head', node);

    // What it is given.
    const settled = new Set(); // names that are dealt with
    const waits = has(fn.body, (one) => one.type === 'AwaitExpression' || (one.type === 'ForOfStatement' && one.await));
    const unused = (pattern) => {
      let yes = true;
      namesIn(pattern, (id) => void (of.get(id).uses.length && (yes = false)));
      return yes;
    };
    const params = [];
    for (const [i, p] of fn.params.entries()) {
      const to = head ? (from[i] && from[i] !== '_' ? from[i] : i ? null : head.asked) : null;
      if (head && !to) {
        // (Blocks don't get this at all.)
        if (!unused(p)) return no('head', node);
        continue;
      }
      if (p.type === 'RestElement') return no('head', node);
      const named = p.type === 'Identifier' ? of.get(p) : null;
      if (named) settled.add(named);
      if (head && from[i] === to) params.push(to);
      if (head && from[i] === '_') params.push('_');
      if (!head) {
        if (named) {
          const good = isName(named.name) && !taken.has(named.name) ? named.name : freeName(named.name, [...taken, ...made.map((one) => one.name)]);
          if (good !== named.name) everywhere(named, good);
          taken.add((named.name = good));
          params.push(good);
          continue;
        }
        const name = freeName(`value${i + 1}`, [...taken, ...made.map((one) => one.name)]);
        taken.add(name);
        params.push(name);
        start.push(() => takenFrom(p, name));
        continue;
      }
      const isName_ = to === from[i];
      if (named) {
        if (isName_) {
          // (A name that gets another value is one of its own.)
          if (named.sets) {
            settled.delete(named);
            start.push(() => takenFrom(p, to));
          } else if (named.name !== to) named.uses.forEach((use) => say(use, to));
          continue;
        }
        const once = !named.sets && named.uses.length <= 1 && !waits && !named.uses.some((use) => isDeep(use, fn));
        if (once || (to === 'today()' && !named.sets && !waits)) named.uses.forEach((use) => say(use, to));
        else {
          settled.delete(named);
          start.push(() => takenFrom(p, to));
        }
        continue;
      }
      // ({ id, title }) => …: the fields themselves, where nothing changes them before they are read.
      const simple = p.type === 'ObjectPattern' && p.properties.every((x) => x.type === 'Property' && !x.computed && x.value.type === 'Identifier');
      const fields = simple ? p.properties.map((x) => [of.get(x.value), x.key.name ?? x.key.value]) : [];
      if (simple && isName_ && fields.every(([one, key]) => !one.sets && isKey(key) && !isSet(key))) {
        for (const [one, key] of fields) {
          settled.add(one);
          one.uses.forEach((use) => say(use, `${to}.${key}`));
        }
      } else start.push(() => takenFrom(p, to));
    }

    // What it makes itself.
    const itsItem = fn.params[from.indexOf('item')];
    const usesItem = !!itsItem && from.includes('item') && !unused(itsItem);
    for (const one of made) {
      if (!mine(one) || settled.has(one)) continue;
      const up = parentOf.get(one.node);
      const isSmall = (one.kind === 'param' && !fn.params.some((p) => p.start <= one.node.start && one.node.end <= p.end)) || (up?.type === 'VariableDeclarator' && /^For(?:Of|In)/.test(parentOf.get(parentOf.get(up))?.type));
      const isFree = (name) => !taken.has(name) && !made.some((other) => mine(other) && other.name === name);
      // (What blocks have a name for already.)
      const its = isNewNote(up) ? 'made' : one.kind === 'catch' ? 'error' : '';
      const wanted = its && isFree(its) ? its : one.name;
      // (A loop may have an item of its own, where nobody needs the one that is there.)
      const good = (isName(wanted) && !taken.has(wanted)) || (isSmall && wanted === 'item' && !usesItem);
      const name = good ? wanted : freeName(wanted, [...taken, ...made.map((other) => other.name)]);
      if (name !== one.name) everywhere(one, name);
      // (Two loops, one after the other, may both have an item.)
      if (!isSmall || made.some((other) => other !== one && mine(other) && other.name === name && reaches(one, other))) taken.add(name);
      one.name = name;
    }

    // Its head, and what goes first.
    const open = code.indexOf('(', fn.type === 'ArrowFunctionExpression' ? fn.start : fn.id ? fn.id.end : fn.start);
    const [first, last] = [fn.params[0], fn.params.at(-1)];
    const says = start.map((line) => line()).join(' ');
    if (first) {
      const bare = open < 0 || open > first.start;
      const list = params.join(', ');
      for (const p of fn.params) drop(p.start, p.end);
      change(first.start, last.end, bare && params.length !== 1 ? `(${list})` : bare && !/^[\p{L}\p{N}_$]+$/u.test(list) ? `(${list})` : list);
    }
    if (says) {
      const { body } = fn;
      if (body.type === 'BlockStatement') change(body.start + 1, body.start + 1, ` ${says}`);
      else {
        const after = code.indexOf('=>', last ? last.end : fn.start) + 2;
        change(after, after, ` { ${says}${head ? '' : ' return ('}`);
        change(fn.end, fn.end, head ? '; }' : '); }');
      }
    }
    return null;
  }
  /** A piece of it with what was changed in there until now. */
  function now({ start, end }) {
    return applied(code.slice(start, end), edits.filter(([from, to]) => from >= start && to <= end).map(([from, to, by]) => [from - start, to - start, by]));
  }
  /** What a function takes, as a line of its own: let title = item; or const { id } = item; */
  function takenFrom(p, name) {
    let sets = 0;
    namesIn(p, (id) => void (sets += of.get(id).sets));
    const [what, other] = p.type === 'AssignmentPattern' ? [p.left, p.right] : [p];
    return `${sets ? 'let' : 'const'} ${now(what)} = ${other ? `${name} === undefined ? ${now(other)} : ${name}` : name};`;
  }
  /** What was to be changed in here is replaced as a whole. */
  function drop(from, to) {
    for (let i = edits.length - 1; i >= 0; i--) if (edits[i][0] >= from && edits[i][1] <= to) edits.splice(i, 1);
  }
  /** Whether a field of this name is given another value anywhere in the file. */
  function isSet(key) {
    return has(tree, (one) => (one.type === 'AssignmentExpression' && one.left.type === 'MemberExpression' && (one.left.computed || one.left.property.name === key)) || (one.type === 'UpdateExpression' && one.argument.property?.name === key));
  }
  /** Whether a name is used in a function inside this one: that may run later. */
  function isDeep(use, fn) {
    for (let up = parentOf.get(use); up && up !== fn; up = parentOf.get(up)) if (isFunction(up)) return true;
    return false;
  }
  /** Whether one of two names is made where the other can be seen. */
  function reaches(a, b) {
    const room = (one) => {
      let up = parentOf.get(one.node);
      while (up && !/^(?:BlockStatement|For)|Function/.test(up.type)) up = parentOf.get(up);
      return up;
    };
    const [x, y] = [room(a), room(b)];
    return !x || !y || (x.start <= b.node.start && b.node.end <= x.end) || (y.start <= a.node.start && a.node.end <= y.end);
  }

  const lines = tops.map(({ node }) => lineAt(code, node.start).line);
  return { code: applied(code, edits), tops: tops.map(({ named, head }, i) => ({ line: lines[i], name: named?.name, head })) };
}
const has = (tree, is) => {
  let found = false;
  walk(tree, (node) => {
    found ||= is(node);
    return !found;
  });
  return found;
};
/** const made = await notes.create({ … }) */
const isNewNote = (up) => up?.type === 'VariableDeclarator' && up.init?.type === 'AwaitExpression' && up.init.argument.type === 'CallExpression' && up.init.argument.callee.property?.name === 'create' && up.init.argument.callee.object?.name === 'notes';
function applied(code, edits) {
  const all = [...new Map(edits.map((edit) => [`${edit[0]} ${edit[1]}`, edit])).values()].sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  return all.reduce((text, [from, to, by]) => text.slice(0, from) + by + text.slice(to), code);
}
