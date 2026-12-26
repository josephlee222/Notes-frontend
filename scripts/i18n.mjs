// The app's texts and their translations (src/i18n/README.md).
//
//   npm run i18n                   what is missing or left over in each language, and text that isn't translated
//   npm run i18n -- --write        also adds the missing texts to each file (empty, to fill in), drops the ones
//                                  no longer used, and puts them in the order of the code
//   npm run i18n -- --context      every text with where it is used, for whoever translates
//   npm run i18n -- --raw a.jsx b  text in these files that people see and isn't translated (--all: any string
//                                  that looks like text, to go through by hand)
//
// src/i18n/i18n.test.js runs the same checks, so CI fails when a text is missing in a language.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const LOCALES = path.join(SRC, 'i18n/locales');
const CALLS = new Set(['t', 'tn', 'tx', 'txn', 'msg']);
const COUNTED = new Set(['tn', 'txn']);

// Names and terms that stay as they are in every language, wherever they show.
const SAME = new Set(['Cloud Notepad', 'Cloud Notepad · API', 'Markdown', 'Claude', 'Claude Code', 'ChatGPT', 'Mermaid', 'LaTeX', 'KaTeX', 'JSON', 'MCP', 'PDF', 'URL', 'Ctrl', 'Alt', 'Esc', 'Shift', 'Enter', 'px', 'ms', 'KB', 'MB', 'GB']);
// The editor's test page (/lab/editor) isn't part of the app.
const SKIP = /[\\/]EditorLab\.jsx$|\.test\.jsx?$|[\\/]i18n[\\/](index|languages|msg)\.js$/;

const walkDir = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkDir(path.join(dir, e.name)) : [path.join(dir, e.name)]));
export const sourceFiles = () => walkDir(SRC).filter((f) => /\.jsx?$/.test(f) && !SKIP.test(f)).sort();

const parse = (code) => parseAst(code, { lang: 'jsx' });
const lineAt = (code, pos) => code.slice(0, pos).split('\n').length;
const isNode = (x) => x && typeof x === 'object' && typeof x.type === 'string';
function children(node) {
  const out = [];
  for (const k in node) {
    if (Array.isArray(node[k])) out.push(...node[k].filter(isNode));
    else if (isNode(node[k])) out.push(node[k]);
  }
  return out;
}
const text = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type === 'TemplateLiteral' && !node.expressions.length) return node.quasis[0].value.cooked;
  return null;
};
const calleeName = (node) => (node.callee?.type === 'Identifier' ? node.callee.name : node.callee?.type === 'MemberExpression' ? node.callee.property?.name : '');
const isTranslation = (node) => node.type === 'CallExpression' && node.callee.type === 'Identifier' && CALLS.has(node.callee.name);

// Names a function or block declares, to catch a local `t` (a theme, a task, a timer) hiding the t() a text calls.
const names = (p) =>
  !p ? [] : p.type === 'Identifier' ? [p.name] : p.type === 'ObjectPattern' ? p.properties.flatMap((x) => names(x.value || x.argument)) : p.type === 'ArrayPattern' ? p.elements.flatMap(names) : p.type === 'AssignmentPattern' ? names(p.left) : p.type === 'RestElement' ? names(p.argument) : [];
function declared(node) {
  if (/Function/.test(node.type)) return node.params.flatMap((p) => names(p));
  if (node.type === 'BlockStatement') return node.body.flatMap((s) => (s.type === 'VariableDeclaration' ? s.declarations.flatMap((d) => names(d.id)) : []));
  if (/^For/.test(node.type)) return [node.init || node.left].flatMap((s) => (s?.type === 'VariableDeclaration' ? s.declarations.flatMap((d) => names(d.id)) : []));
  return [];
}

/** Every text in the code: Map key -> { places: [{ file, line }], one } in the order of the files. Also calls that can't be read. */
export function collect(files = [...sourceFiles(), path.join(SRC, 'i18n/index.js')]) {
  const keys = new Map();
  const problems = [];
  for (const f of files) {
    const code = fs.readFileSync(f, 'utf8');
    const file = path.relative(ROOT, f);
    const visit = (node, hidden) => {
      const local = declared(node).filter((n) => CALLS.has(n));
      if (local.length) hidden = [...hidden, ...local];
      if (isTranslation(node)) {
        const name = node.callee.name;
        const at = COUNTED.has(name) ? 2 : 0;
        const arg = node.arguments[at];
        const place = { file, line: lineAt(code, node.start) };
        if (hidden.includes(name)) problems.push({ ...place, why: `${name}() here is a local variable, not the translation: rename the variable` });
        // Both texts of `t(on ? 'Turn off' : 'Turn on')` count; t(item.label) shows text marked with msg() elsewhere.
        const literals = arg?.type === 'ConditionalExpression' ? [text(arg.consequent), text(arg.alternate)] : [text(arg)];
        const vars = node.arguments[at + 1];
        const ctx = name === 'msg' ? text(vars) : vars?.type === 'ObjectExpression' ? text(vars.properties.find((p) => p.key?.name === 'ctx')?.value) : null;
        if (arg?.type === 'TemplateLiteral' && arg.expressions.length) problems.push({ ...place, why: `${name}() with \${...} in the text: use {name} and pass the value` });
        for (const s of literals) {
          if (s == null) continue;
          if (!s.trim() || s !== s.trim()) problems.push({ ...place, why: `${name}(${JSON.stringify(s)}): no spaces around the text` });
          if (s.includes('||')) problems.push({ ...place, why: `${name}(${JSON.stringify(s)}): || separates the context` });
          const key = ctx ? `${s}||${ctx}` : s;
          if (!keys.has(key)) keys.set(key, { places: [], one: at ? text(node.arguments[1]) : null });
          keys.get(key).places.push(place);
        }
        if (at && literals.includes(null)) problems.push({ ...place, why: `${name}() needs both texts written out` });
      }
      children(node).forEach((c) => visit(c, hidden));
    };
    parse(code).body.forEach((n) => visit(n, []));
  }
  return { keys, problems };
}

// ---- Text that isn't translated ----

const ATTRS = /^(label|title|placeholder|aria-label|aria-description|aria-valuetext|alt|primary|secondary|helperText|message|text|subheader|summary|description|noOptionsText|openText|closeText|clearText|loadingText|hint|empty|heading|action|confirm|caption|note|reason)$/;
const PROPS = /^(label|title|placeholder|aria-label|primary|secondary|short|long|text|summary|offText|helperText|message|hint|heading|caption|description|empty)$/;
const SAYS = /^(toast|setError|setMsg|setPwError|setDelError|setNotice|setStatus|setHint|alert|confirm|prompt|ApiError|onError|fail)$/;
const isText = (s) => /\p{L}{2,}/u.test(s) && !/^#[\da-f]{3,8}$/i.test(s) && !SAME.has(s.trim());

/** Text people see that isn't wrapped in t(): [{ file, line, text }]. `all` lists any string that looks like text. */
export function rawTexts(files = sourceFiles(), all = false) {
  const out = [];
  for (const f of files) {
    const code = fs.readFileSync(f, 'utf8');
    const file = path.relative(ROOT, path.resolve(f));
    const add = (node, s) => isText(s) && !/i18n-ignore/.test(code.split('\n')[lineAt(code, node.start) - 1]) && out.push({ file, line: lineAt(code, node.start), text: s.trim().replace(/\s+/g, ' ') });
    // The strings a value can be: through ?:, &&, ||, + and templates, but not into other calls or conditions.
    const values = (node) => {
      if (!node || isTranslation(node)) return;
      const s = text(node);
      if (s != null) add(node, s);
      else if (node.type === 'TemplateLiteral') {
        node.quasis.forEach((q) => add(q, q.value.cooked));
        node.expressions.forEach(values);
      } else if (node.type === 'ConditionalExpression') [node.consequent, node.alternate].forEach(values);
      else if (node.type === 'LogicalExpression' || node.type === 'BinaryExpression') {
        if (node.type === 'LogicalExpression' || node.operator === '+') [node.operator === '&&' ? null : node.left, node.right].forEach(values);
      } else if (node.type === 'ObjectExpression') node.properties.forEach((p) => values(p.value));
      else if (node.type === 'MemberExpression' && node.object.type === 'ObjectExpression') values(node.object);
      else if (node.type === 'JSXExpressionContainer') values(node.expression);
      else if (node.type === 'ArrowFunctionExpression' && node.body.type !== 'BlockStatement') values(node.body);
    };
    const visit = (node, parent) => {
      if (isTranslation(node)) return children(node).filter((c) => text(c) == null).forEach((c) => visit(c, node));
      if (all) {
        const s = text(node);
        const key = parent?.type === 'JSXAttribute' ? parent.name.name : parent?.type === 'Property' ? parent.key?.name || parent.key?.value : '';
        const code = parent?.type?.startsWith('Import') || parent?.type?.startsWith('Export') || /^(sx|className|id|key|type|role|to|href|variant|color|d|viewBox|autoComplete|component)$/.test(key);
        if (s != null && !code && /^\p{Lu}|\p{L}{2,} \p{L}{2,}/u.test(s)) add(node, s);
        if (node.type === 'TemplateLiteral' && node.expressions.length) node.quasis.forEach((q) => /\p{L}{2,} | \p{L}{2,}|^\p{Lu}/u.test(q.value.cooked) && add(q, q.value.cooked));
        if (node.type === 'JSXText') add(node, node.value);
      } else if (node.type === 'JSXText') add(node, node.value);
      else if (node.type === 'JSXAttribute' && ATTRS.test(node.name.name || '')) values(node.value);
      else if (node.type === 'JSXExpressionContainer' && parent?.type === 'JSXElement') values(node.expression);
      else if (node.type === 'Property' && PROPS.test(node.key.name || node.key.value || '') && node.value.type !== 'ObjectExpression') values(node.value);
      else if ((node.type === 'CallExpression' || node.type === 'NewExpression') && SAYS.test(calleeName(node))) node.arguments.slice(0, 1).forEach(values);
      children(node).forEach((c) => visit(c, node));
      return undefined;
    };
    parse(code).body.forEach((n) => visit(n, null));
  }
  const seen = new Set();
  return out.filter((r) => !seen.has(`${r.file}:${r.line}:${r.text}`) && seen.add(`${r.file}:${r.line}:${r.text}`));
}

// ---- Translations ----

const marks = (s) => [...s.matchAll(/\{\w+\}|<\/?\w+>/g)].map((m) => m[0]).sort();
export const languageFiles = () => fs.readdirSync(LOCALES).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
export const readLanguage = (id) => JSON.parse(fs.readFileSync(path.join(LOCALES, `${id}.json`), 'utf8'));

/** What is wrong with a language's file: { missing, unused, marks: texts whose {names} or <tags> differ }. */
export function checkLanguage(id, keys = collect().keys) {
  const texts = readLanguage(id);
  const forms = (v) => (typeof v === 'string' ? [v] : Object.values(v));
  return {
    missing: [...keys.keys()].filter((k) => !texts[k]),
    unused: Object.keys(texts).filter((k) => !keys.has(k)),
    // A translation may leave out {n} ("one note" forms), never add or lose anything else.
    marks: Object.keys(texts).filter((k) => {
      const want = marks(k.split('||')[0]).filter((m) => m !== '{n}').join();
      return texts[k] && forms(texts[k]).some((s) => marks(s).filter((m) => m !== '{n}').join() !== want);
    }),
  };
}

function main() {
  const args = process.argv.slice(2);
  const has = (a) => args.includes(a);
  const files = args.filter((a) => !a.startsWith('--')).map((f) => path.resolve(f));
  if (has('--raw')) {
    rawTexts(files.length ? files : undefined, has('--all')).forEach((r) => console.log(`${r.file}:${r.line}  ${r.text}`));
    return;
  }
  const { keys, problems } = collect(files.length ? files : undefined);
  if (has('--context')) {
    const lines = new Map();
    const lineOf = ({ file, line }) => {
      if (!lines.has(file)) lines.set(file, fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n'));
      return lines.get(file)[line - 1].trim();
    };
    for (const [k, { places, one }] of keys) console.log(`${JSON.stringify(k)}${one ? `  (one: ${JSON.stringify(one)})` : ''}\n${places.slice(0, 3).map((p) => `    ${p.file}:${p.line}  ${lineOf(p).slice(0, 200)}`).join('\n')}`);
    return;
  }
  let bad = problems.length;
  problems.forEach((p) => console.log(`✗ ${p.file}:${p.line}  ${p.why}`));
  const raw = rawTexts();
  bad += raw.length;
  raw.forEach((r) => console.log(`✗ ${r.file}:${r.line}  not translated: ${r.text}`));
  console.log(`${keys.size} texts`);
  for (const id of languageFiles()) {
    if (has('--write')) {
      const old = readLanguage(id);
      const next = Object.fromEntries([...keys.keys()].map((k) => [k, old[k] || '']));
      fs.writeFileSync(path.join(LOCALES, `${id}.json`), `${JSON.stringify(next, null, 2)}\n`);
    }
    const r = checkLanguage(id, keys);
    bad += r.missing.length + r.unused.length + r.marks.length;
    console.log(`${id}: ${r.missing.length} missing, ${r.unused.length} no longer used, ${r.marks.length} with other {names} or <tags>`);
    [['missing', r.missing], ['unused', r.unused], ['names or tags', r.marks]].forEach(([why, list]) => list.slice(0, 40).forEach((k) => console.log(`  ${why}: ${JSON.stringify(k)}`)));
  }
  process.exit(bad ? 1 : 0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
