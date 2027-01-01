// Puts into a script of the preview that each step says that it runs, and what came of it, for "See it run". Only loaded when that is on.
//
//   when.pressed('add', () => {        when.pressed('add', () => {__at(0);
//     data.glasses += 1;                 __at(1);__saw(1, data.glasses += 1);
//     if (data.glasses >= 8) go();       __at(2);if (__saw(2, data.glasses >= 8)) {__at(3);go();}
//   });                                });
//
// standalone/watch.js answers these calls. What runs while the file is read says nothing: it only says what should happen later. Nothing moves to another line, so mistakes
// stay where they are.
import { inside, lineAt, textOf } from './parse.js';

const LOOPS = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement']);
const QUIET = new Set(['FunctionDeclaration', 'ClassDeclaration', 'BlockStatement', 'EmptyStatement']); // nothing happens there, or only further inside
const isFunction = (node) => /Function/.test(node?.type);
/** (Its name comes from where it stands: in a call it would have none.) */
const isNamedByPlace = (node) => isFunction(node) || node?.type === 'ClassExpression';
const kindOf = (node) => (LOOPS.has(node.type) ? 'loop' : node.type === 'IfStatement' ? 'if' : 'do');
/** What is behind a label. */
const behind = (node) => (node.type === 'LabeledStatement' ? behind(node.body) : node);
/** 60, and 5 * 60. */
const numberOf = (node) => (typeof node?.value === 'number' ? node.value : node?.type === 'BinaryExpression' && node.operator === '*' ? numberOf(node.left) * numberOf(node.right) : NaN);

/** Tells which calls are those of `when` from the kit, by whatever name this file has it: call -> { when: 'pressed', of: 'add' } or null. */
function eventsIn(tree) {
  const own = new Set();
  const all = new Set();
  for (const { type, source, specifiers } of tree.body) {
    if (type !== 'ImportDeclaration' || !/(?:^|\/)kit\.js$/.test(textOf(source))) continue;
    for (const one of specifiers) {
      if (one.type === 'ImportNamespaceSpecifier') all.add(one.local.name);
      else if (one.imported?.name === 'when') own.add(one.local.name);
    }
  }
  const isWhen = (node) => (node.type === 'Identifier' ? own.has(node.name) : node.type === 'MemberExpression' && !node.computed && node.property.name === 'when' && all.has(node.object.name));
  return (call) => {
    if (call.type !== 'CallExpression' || call.callee.type !== 'MemberExpression' || call.callee.computed || !isWhen(call.callee.object)) return null;
    const [first] = call.arguments;
    const of = textOf(first) ?? numberOf(first);
    return { when: call.callee.property.name, ...(of === of && { of }) };
  };
}

/** What a function is called where it stands, or nothing. */
function nameOf(node, over) {
  const at = node.id || (over.type === 'VariableDeclarator' ? over.id : over.type === 'AssignmentExpression' ? (over.left.property ?? over.left) : over.key);
  return at?.type === 'Identifier' ? at.name : undefined;
}

/**
 * What has to go in, for cut() in transform.js: [{ at, text, after?, to? }]. Puts a site for each into sites, and its number is its place there:
 *   { path, line, kind, root, when?, of?, name? }
 *   kind   'start' of a function that nothing of ours is around: when and of, if it was given to `when`, or its name
 *          'do' a step, 'if', 'loop', and 'turn' of a loop
 *   root   the number of the start that it belongs to; of a turn `of` is the number of its loop
 */
export function marks(tree, code, path, sites) {
  const puts = [];
  const numbers = new Map(); // node -> its number
  const chained = new Set(); // each `if` behind an `else`
  const eventOf = eventsIn(tree);
  const site = (node, kind, more) => sites.push({ path, line: lineAt(code, node.start).line, kind, ...more }) - 1;
  const around = (node, head, tail) => puts.push({ at: node.start, text: head }, { at: node.end, text: tail, after: true });
  function saw(node, n) {
    if (!node || n == null || isNamedByPlace(node)) return;
    // (a, b has to stay one.)
    if (node.type === 'SequenceExpression') around(node, `__saw(${n}, (`, '))');
    else around(node, `__saw(${n}, `, ')');
  }

  /** One of several under each other. */
  function step(node, root) {
    const does = behind(node);
    if (QUIET.has(does.type)) return;
    const n = site(node, kindOf(does), { root });
    numbers.set(does, n);
    puts.push({ at: node.start, text: `__at(${n});` });
  }
  /** One that stands where others have brackets. */
  function alone(node, root) {
    if (!node || QUIET.has(node.type)) return;
    around(node, '{', '}');
    step(node, root);
  }

  const MARK = {
    BlockStatement: (node, root) => node.body.forEach((one) => step(one, root)),
    SwitchCase: (node, root) => node.consequent.forEach((one) => step(one, root)),
    IfStatement(node, root, n) {
      alone(node.consequent, root);
      if (chained.has(node)) around(node.test, `__saw(${n}, (__at(${n}), `, '))'); // (there is no room for a step between `else` and `if`)
      else saw(node.test, n);
      if (node.alternate?.type !== 'IfStatement') return alone(node.alternate, root);
      numbers.set(node.alternate, site(node.alternate, 'if', { root }));
      return void chained.add(node.alternate);
    },
    ReturnStatement: (node, root, n) => saw(node.argument, n),
    VariableDeclaration(node, root, n) {
      const [{ id, init }] = node.declarations;
      if (node.declarations.length === 1 && id.type === 'Identifier') saw(init, n);
    },
    ExpressionStatement({ expression: does }, root, n) {
      if (does.type === 'AssignmentExpression' || (does.type === 'UpdateExpression' && does.prefix)) saw(does, n);
      // n++ gives what it was before: here ++n does the same, and gives what it is now.
      else if (does.type === 'UpdateExpression') puts.push({ at: does.start, text: `__saw(${n}, ${does.operator}` }, { at: does.end - 2, to: does.end, text: ')', after: true });
    },
  };
  function loop(node, root, n) {
    const turn = `__at(${site(node, 'turn', { root, of: n })});`;
    if (node.body.type === 'BlockStatement') return void puts.push({ at: node.body.start + 1, text: turn });
    around(node.body, `{${turn}`, '}');
    return step(node.body, root);
  }

  /** A function that runs by itself: what is in it belongs to it. Gives its number. */
  function begin(node, over, event) {
    const n = site(event ? over : node, 'start', { root: sites.length, ...(event || { name: nameOf(node, over) }) });
    if (node.body.type === 'BlockStatement') puts.push({ at: node.body.start + 1, text: `__at(${n});` });
    else {
      const does = site(node.body, 'do', { root: n });
      around(node.body, `(__at(${n}),__at(${does}),`, ')');
      saw(node.body, does);
    }
    return n;
  }
  (function look(node, root, over) {
    const event = isFunction(node) && over.type === 'CallExpression' && over.arguments.includes(node) ? eventOf(over) : null;
    if (isFunction(node) && (event || root == null)) root = begin(node, over, event);
    // One that is given by its name: when.opens('main', begin).
    const given = eventOf(node);
    const last = given && node.arguments.at(-1);
    if (last && !isFunction(last) && !/Literal$|^Spread/.test(last.type)) around(last, `__on(${site(node, 'start', { root: sites.length, ...given })}, `, ')');
    if (root != null) {
      const n = numbers.get(node);
      if (LOOPS.has(node.type)) loop(node, root, n);
      else if (n != null || node.type === 'BlockStatement' || node.type === 'SwitchCase') MARK[node.type]?.(node, root, n);
    }
    inside(node).forEach((one) => look(one, root, node));
  })(tree, null, tree);
  return puts;
}
