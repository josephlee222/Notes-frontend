// What the blocks of "Functions" become: blocks of the person's own, and code of their own in a block. That code has to be whole by itself: nothing in it may end up
// around the code next to it.
import { parse, parseExpressionAt, tokenizer, tokTypes } from 'acorn';
import { t } from '../../../../kit/texts.js';
import { namesIn } from '../../code/scope.js';
import { KIT } from '../kitNames.js';
import { ANY } from '../types.js';
import { ATOM, AWAIT, value } from './tools.js';

const AS = { ecmaVersion: 'latest', sourceType: 'module', allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true };
/** The names that get another value in a piece of code. */
export function setIn(code) {
  const all = [];
  try {
    walk(parse(clean(code), AS), (node) => {
      if (node.type === 'AssignmentExpression') namesIn(node.left, ({ name }) => all.push(name));
      if (node.type === 'UpdateExpression') namesIn(node.argument, ({ name }) => all.push(name));
    });
  } catch {
    // (What can't be read is said where it is written.)
  }
  return all;
}
/** What needs no brackets, wherever it stands. */
const HOLDS = /^(?:Identifier|Literal|MemberExpression|CallExpression|ArrayExpression|TemplateLiteral)$/;
const isFunction = (node) => /Function/.test(node.type);
/** Every node with those it is in, the nearest last. */
function walk(node, visit, over = []) {
  visit(node, over);
  for (const [key, child] of Object.entries(node)) {
    if (!child || typeof child !== 'object' || key === 'regex' || (key === 'value' && !child.type)) continue;
    for (const one of Array.isArray(child) ? child : [child]) if (one?.type) walk(one, visit, [...over, node]);
  }
}
/** The names that code uses, as { from, to, name, short: in { name } }; waits: whether it has an await of its own; makes: what it declares for what comes after it. */
function look(tree) {
  const uses = [];
  let waits = false;
  walk(tree, (node, over) => {
    const up = over.at(-1);
    if ((node.type === 'AwaitExpression' || (node.type === 'ForOfStatement' && node.await)) && !over.some(isFunction)) waits = true;
    if (node.type !== 'Identifier') return;
    if ((up?.type === 'MemberExpression' && up.property === node && !up.computed) || (/^(?:Property|MethodDefinition|PropertyDefinition)$/.test(up?.type) && up.key === node && !up.computed && !up.shorthand)) return;
    if (up?.type === 'Property' && up.shorthand && up.value !== node) return;
    uses.push({ from: node.start, to: node.end, name: node.name, short: !!up?.shorthand });
  });
  const makes = new Set();
  for (const node of tree.body || []) {
    if (node.type === 'VariableDeclaration') node.declarations.forEach((d) => namesIn(d.id, ({ name }) => makes.add(name)));
    else if (node.id) makes.add(node.id.name);
  }
  return { uses, waits, makes };
}

/** The code with the names as they are called in this file. What it uses of the kit is imported. */
function withNames(w, block, code, { uses, makes }) {
  let out = code;
  for (const { from, to, name, short } of uses.toReversed()) {
    if (makes.has(name)) continue;
    const here = w.look(name);
    const is = here ? here.code : w.known.functions.has(name) ? w.calls(name) : KIT.has(name) ? w.kit(name) : name;
    if (is !== name) out = out.slice(0, from) + (short ? `${name}: ${is}` : is) + out.slice(to);
  }
  return out;
}
const clean = (code) => String(code ?? '').replaceAll('\0', '').replace(/\r\n?/g, '\n').trim();
const wrong = (w, block, error) => w.problem(block, t("This code can't be read: {error}", { error: String(error?.message || '').replace(/ \(\d+:\d+\)$/, '') }));

/** await, where it can be. */
function waiting(w, block, { waits }) {
  if (!waits || !w.handler) return true;
  if (w.handler.sync) {
    w.problem(block, t("This has to wait for something, and that can't be done in here. Keep it under a name first, above."));
    return false;
  }
  return (w.handler.waits = true);
}

/** What a function of the person's own is called with. */
function called(w, block) {
  const name = w.own(w.field(block, 'NAME'), 'myBlock');
  const is = w.known.functions.get(name);
  if (!is) return void w.problem(block, w.field(block, 'NAME') ? t('There is no block “{name}” any more.', { name: w.field(block, 'NAME') }) : t('Choose one of your own blocks. “to do” makes one.'));
  const given = is.inputs.map((_, i) => w.value(block, `ARG${i}`).code);
  const code = `${w.calls(name)}(${given.join(', ')})`;
  return is.async ? w.wait(block, code) : value(code);
}

export const CODE = {
  run: (w, block) => {
    const it = called(w, block);
    return it ? `${it.code};` : null;
  },
  result(w, block) {
    const is = w.known.functions.get(w.own(w.field(block, 'NAME'), 'myBlock'));
    if (is && !is.gives) w.problem(block, t('“{name}” gives nothing back. Put “give back” into it.', { name: w.field(block, 'NAME') }), 'warning');
    return called(w, block) || value('null');
  },
  give_back(w, block) {
    if (!w.handler?.isFunction) w.problem(block, t('This only works in a block of your own, under “to do”.'), 'warning');
    if (w.handler) w.handler.gives = true;
    return `return ${w.value(block, 'VALUE').code};`;
  },
  code(w, block) {
    const code = clean(w.field(block, 'CODE'));
    if (!code) return null;
    try {
      const tree = parse(code, AS);
      if (tree.body.some((node) => /^(?:Import|Export)/.test(node.type))) return void w.problem(block, t('There can be no import or export in here. All of the guide is there by itself.'));
      const found = look(tree);
      if (!waiting(w, block, found)) return null;
      for (const name of found.makes) {
        w.handler?.codes.add(name);
        w.mine.add(name);
        w.give(name, { code: name, type: ANY });
      }
      // (A line under it that begins with a bracket would go on with it.)
      const last = tree.body.at(-1);
      const open = last && !/[;}]/.test(code[last.end - 1]);
      return withNames(w, block, open ? `${code.slice(0, last.end)};${code.slice(last.end)}` : code, found);
    } catch (error) {
      return void wrong(w, block, error);
    }
  },
  code_value(w, block) {
    const code = clean(w.field(block, 'CODE')).replace(/;+$/, '');
    try {
      const tree = parseExpressionAt(code, 0, AS);
      // (It reads only as far as the first value goes. Nothing but a comment may come after that.)
      const rest = tokenizer(code.slice(tree.end), AS).getToken();
      if (rest.type !== tokTypes.eof) throw new SyntaxError('Unexpected token');
      const found = look(tree);
      if (!waiting(w, block, found)) return value('null');
      const whole = withNames(w, block, code.slice(0, tree.end), found);
      if (tree.type === 'AwaitExpression') return value(whole, ANY, AWAIT, { raw: true });
      return value(HOLDS.test(tree.type) ? whole : `(${whole})`, ANY, ATOM, { raw: true });
    } catch (error) {
      wrong(w, block, error);
      return value('null');
    }
  },
};
