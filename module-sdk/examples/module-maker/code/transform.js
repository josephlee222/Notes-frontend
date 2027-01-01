// Makes the files of a package ready to run in the preview. They can't be fetched there, so each script becomes a blob: module, and what it imports has to be named by
// the address of that one's blob: which is why they are made one after the other, what is imported first.
//
//   const { order, errors, cycles } = prepare(textFiles(project));
//   for (const { path, parts } of order) urls[path] = blob(parts.map((p) => (typeof p === 'string' ? p : urls[p.importOf])).join(''));
import { t } from '../../../kit/texts.js';
import { inside, lineAt, parse, textOf } from './parse.js';
import { syntaxOf } from './syntax.js';

// Ours, in one piece and large: it isn't gone through each time.
const WHOLE = new Set(['kit.js']);
const LOOPS = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement']);

/** 'a/b.js' and './c.js' -> 'a/c.js'; null for what isn't a file of the package. */
export function pathOf(from, to) {
  if (!/^\.{1,2}\//.test(to)) return null;
  const path = from.split('/').slice(0, -1);
  for (const part of to.replace(/[?#].*$/, '').split('/')) {
    // (Out of the package: in the app there is nothing of it up there.)
    if (part === '..' && !path.length) return null;
    if (part === '..') path.pop();
    else if (part && part !== '.') path.push(part);
  }
  return path.join('/');
}

/** What a script imports: [{ source, from, to, now }]; from and to are of the text between the quotes, now: false for import('…'), which comes later. */
export function importsIn(tree) {
  const found = [];
  const add = (node, now = true) => textOf(node) != null && found.push({ source: textOf(node), from: node.start + 1, to: node.end - 1, now });
  for (const node of tree.body) if (node.source && /^(?:Import|Export)/.test(node.type)) add(node.source);
  (function look(node) {
    if (node.type === 'ImportExpression') add(node.source, false);
    inside(node).forEach(look);
  })(tree);
  return found.sort((a, b) => a.from - b.from);
}

/** What has to go in so that each turn of each loop says so: [{ at, text }]. Nothing moves to another line. */
function guards(tree, code, path) {
  const puts = [];
  (function look(node) {
    if (LOOPS.has(node.type)) {
      const call = `__loop(${JSON.stringify(`${path}:${lineAt(code, node.start).line}`)});`;
      if (node.body.type === 'BlockStatement') puts.push({ at: node.body.start + 1, text: call });
      else puts.push({ at: node.body.start, text: `{${call}` }, { at: node.body.end, text: '}', after: true });
    }
    inside(node).forEach(look);
  })(tree);
  return puts;
}

/** The script with these in it: [text | { importOf: path }]. */
function cut(code, puts) {
  const parts = [];
  let text = '';
  let at = 0;
  // (At one place, what ends there goes before what begins there.)
  for (const put of puts.map((p, i) => ({ ...p, i })).sort((a, b) => a.at - b.at || (a.after ? 0 : 1) - (b.after ? 0 : 1) || (a.after ? b.i - a.i : a.i - b.i))) {
    text += code.slice(at, put.at);
    at = put.to ?? put.at;
    if (put.importOf) {
      parts.push(text, { importOf: put.importOf });
      text = '';
    } else text += put.text;
  }
  return [...parts, text + code.slice(at)];
}

/**
 * files: Map of path -> text, as textFiles() gives them, with kit.js. Gives
 *   order    [{ path, parts: [text | { importOf: path }] }]: the scripts, each after those that it imports
 *   errors   [{ path, line, column, text }]: what isn't right; a script with one isn't in the order, nor is one that imports it
 *   cycles   [['a.js', 'b.js']]: scripts that import each other, so that none can be the first. (Each is an error, too)
 *   sites    with marks, what the numbers in them stand for
 * guard: true has each loop call __loop('main.js:12'), see loops.js. marks: { add: marks() of marks.js, of: (path) => whether this script gets them }.
 */
export function prepare(files, { guard = true, marks = null, whole = WHOLE } = {}) {
  const errors = [];
  const sites = [];
  const cycles = [];
  const scripts = new Map();
  for (const [path, code] of files) {
    if (!/\.m?js$/.test(path)) continue;
    if (whole.has(path)) {
      scripts.set(path, { parts: [code], needs: [] });
      continue;
    }
    const { tree } = parse(code);
    if (!tree) {
      const { line, column, text } = syntaxOf(code);
      errors.push({ path, line, column, text });
      continue;
    }
    const puts = guard ? guards(tree, code, path) : [];
    if (marks?.of(path)) puts.push(...marks.add(tree, code, path, sites));
    const needs = [];
    for (const { source, from, to } of importsIn(tree)) {
      const target = pathOf(path, source);
      if (target && /\.m?js$/.test(target) && files.has(target)) {
        needs.push({ path: target, at: from });
        puts.push({ at: from, to, importOf: target });
      } else errors.push({ path, ...lineAt(code, from), text: wrongImport(source) });
    }
    scripts.set(path, { parts: cut(code, puts), needs });
  }

  const order = [];
  const state = new Map(); // path -> 'going', 'done' or 'left'
  const broken = new Set(errors.map(({ path }) => path));
  function add(path, way) {
    const is = state.get(path);
    if (is === 'going') {
      const ring = way.slice(way.indexOf(path));
      cycles.push(ring);
      const last = ring.at(-1);
      errors.push({ path: last, ...lineAt(files.get(last), scripts.get(last).needs.find((n) => n.path === path).at), text: t('These files import each other in a circle: {files}. Put what both need into a file of its own.', { files: [...ring, path].join(' → ') }) });
      return false;
    }
    if (is) return is === 'done';
    state.set(path, 'going');
    const script = scripts.get(path);
    const fine = !!script && !broken.has(path) && script.needs.map((need) => add(need.path, [...way, path])).every(Boolean);
    state.set(path, fine ? 'done' : 'left');
    if (fine) order.push({ path, parts: script.parts });
    return fine;
  }
  for (const path of scripts.keys()) add(path, []);
  return { order, errors, cycles, ...(marks && { sites }) };
}

/** Why something can't be imported, in plain words. */
export function wrongImport(source) {
  if (/^(?:https?:)?\/\//.test(source)) return t("Code from another website can't be used in a module: “{name}”", { name: source });
  if (!/^\.{0,2}\//.test(source)) return t("“{name}” can't be imported. Only files of this module can, such as ./kit.js", { name: source });
  return t('There is no file “{name}” in this module', { name: source.replace(/^\.?\//, '') });
}
