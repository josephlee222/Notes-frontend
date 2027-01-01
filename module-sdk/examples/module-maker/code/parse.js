// Reading JavaScript, for the checks and for the preview. (Acorn says what is wrong at its place, and gives the tree of what is right.)
import { parse as read } from 'acorn';

/** As the files of a package run: as modules of a new browser. */
export const AS = { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true };

const trees = new Map(); // code -> what came of it; only the last few
/** { tree } or { error }: of the same text only once. */
export function parse(code) {
  let found = trees.get(code);
  if (found) return found;
  try {
    found = { tree: read(code, AS) };
  } catch (error) {
    if (error.pos == null) throw error;
    found = { error };
  }
  if (trees.size > 11) trees.delete(trees.keys().next().value);
  trees.set(code, found);
  return found;
}

/** The nodes right under this one, in the order of the code. */
export function inside(node) {
  const all = [];
  for (const key in node) {
    const value = node[key];
    if (!value || typeof value !== 'object' || key === 'value' || key === 'regex') {
      // (`value` is a node in properties and methods, and anything at all in what is written out.)
      if (key === 'value' && value?.type) all.push(value);
    } else if (Array.isArray(value)) {
      for (const one of value) if (one?.type) all.push(one);
    } else if (value.type) all.push(value);
  }
  return all;
}
/** Go through a tree: visit(node, parents), where parents has the nearest one last. What gives false isn't looked into. */
export function walk(tree, visit) {
  const parents = [];
  (function go(node) {
    if (visit(node, parents) === false) return;
    parents.push(node);
    inside(node).forEach(go);
    parents.pop();
  })(tree);
}

/** The line that a place is in, and how far, both from 1. */
export function lineAt(code, pos) {
  let line = 1;
  let start = 0;
  for (let at = code.indexOf('\n'); at >= 0 && at < pos; at = code.indexOf('\n', at + 1)) {
    line++;
    start = at + 1;
  }
  return { line, column: pos - start + 1 };
}

/** The text that is written here as it is, or undefined: 'a', "a" and `a` without anything in it. */
export const textOf = (node) => (node?.type === 'Literal' && typeof node.value === 'string' ? node.value : node?.type === 'TemplateLiteral' && node.quasis.length === 1 ? node.quasis[0].value.cooked : undefined);
