// Code out of an answer. It comes without imports, since nobody gets those right: what it uses without having it is brought in here.
import { KIT } from '../blocks/kitNames.js';
import { scopesOf } from '../blocks/read/scopes.js';
import { importsOf } from '../code/imports.js';
import { isGlobal, ownFunctions } from '../code/names.js';
import { parse, walk } from '../code/parse.js';
import { codeOf } from '../model/logic.js';
import { setFile, setLogic } from '../model/project.js';

const straight = (code) => code.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'");
const unescaped = (code) => code.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
/** Code as it was meant: with straight quotes, and with < in place of &lt;, but only where it can't be read without. */
export function codeFrom(text) {
  const code = text.trim();
  const best = [code, straight(code), unescaped(code), straight(unescaped(code))].find((one) => !parse(one).error) ?? code;
  return best && `${best}\n`;
}

const isOurs = (source) => /(?:^|\/)(?:notes-)?(?:kit|sdk|shared)(?:\.js)?$/.test(source);
/** { code, names }: without what it brings in from the kit and the shared functions, and the names of its own that it had for them: [{ name, as }]. */
function withoutImports(code) {
  const own = importsOf(code).filter(({ source, list, names }) => isOurs(source) && list && names.every(({ name }) => !['*', 'default'].includes(name)));
  const rest = own.reduceRight((all, { from, to }) => all.slice(0, from) + all.slice(to).replace(/^[ \t]*\n/, ''), code);
  return { code: own.length ? rest.replace(/^\n+/, '') : code, names: own.flatMap(({ names }) => names.filter(({ name, as }) => name !== as)) };
}
/** Code as an AI app gets to see it, and as it writes it. */
export const plainCode = (code) => withoutImports(code).code;

/** Everything that a file makes at its top is for others, too. */
function withExports(code) {
  const { tree } = parse(code);
  const own = (tree?.body || []).filter(({ type, kind }) => /^(?:Function|Class)Declaration$/.test(type) || (type === 'VariableDeclaration' && kind !== 'var'));
  return own.reduceRight((all, { start }) => `${all.slice(0, start)}export ${all.slice(start)}`, code);
}

/** The names that code uses without making them: Map of name -> whether it is called. */
function missingIn(tree) {
  const { of } = scopesOf(tree);
  const all = new Map();
  walk(tree, (node, parents) => {
    if (of.get(node) === null) all.set(node.name, all.get(node.name) || (parents.at(-1)?.type === 'CallExpression' && parents.at(-1).callee === node));
  });
  return all;
}
const isFile = (name) => name.endsWith('.js');
const textIn = (project, name) => (isFile(name) ? project.files[name] : project.logic[name]?.use === 'code' ? project.logic[name].text : '') || '';
const putText = (project, name, text) => (isFile(name) ? setFile(project, name, text) : setLogic(project, name, { text }));
const inOrder = (names) => [...new Set(names)].sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1));

/** The project with what these files need brought in: screens, 'shared' or 'week.js'. */
export function withImports(project, names) {
  const mine = names.filter((name) => textIn(project, name).trim());
  const open = mine.filter((name) => !project.screens[name]).reduce((now, name) => putText(now, name, withExports(textIn(now, name))), project);
  return mine.reduce((now, name) => {
    const { code, names: renamed } = withoutImports(textIn(open, name));
    const { tree } = parse(code);
    if (!tree) return now;
    const own = ownFunctions(open, name);
    if (name !== 'shared') codeOf(open, 'shared').functions.forEach((one) => own.set(one, './shared.js'));
    const from = new Map(); // file -> what comes from there
    const bring = (source, what) => from.set(source, [...(from.get(source) || []), what]);
    for (const [one, isCalled] of missingIn(tree)) {
      const other = renamed.find(({ as }) => as === one)?.name;
      if (other) bring(own.get(other) ?? './kit.js', `${other} as ${one}`);
      // (Some of the kit's names are also names of the browser: screen.width is that one, screen() is ours.)
      else if (own.has(one) || (KIT.has(one) && (isCalled || !isGlobal(one, true)))) bring(own.get(one) ?? './kit.js', one);
    }
    const sources = [...from.keys()].sort((a, b) => (b === './kit.js') - (a === './kit.js') || (a < b ? -1 : 1));
    const lines = sources.map((source) => `import { ${inOrder(from.get(source)).join(', ')} } from '${source}';\n`).join('');
    return putText(now, name, `${lines}${lines && !code.startsWith('import ') ? '\n' : ''}${code}`);
  }, open);
}
