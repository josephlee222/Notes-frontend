// An example of the guide on its way into a module: which names it takes from kit.js, and the same with the line that brings them in. Pure, and quick enough to do while drawing.
import { addImport, importsOf } from '../code/imports.js';
import { functionsIn } from '../model/logic.js';
import { setFile, setLogic } from '../model/project.js';
import { ENTRIES } from './data/index.js';

/** Every name that kit.js has. */
export const KIT = new Set(ENTRIES.filter(({ kind, id }) => ['method', 'value', 'command'].includes(kind) && /^[\w$.]+$/.test(id)).map(({ id }) => id.split('.')[0]));

/** Code without its comments and texts, but with what stands in the ${…} of a template. */
const bare = (code) =>
  code
    .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, (all) => (all[0] === '/' ? ' ' : "''"))
    .replace(/`(?:[^`\\]|\\.)*`/g, (all) => `(${[...all.matchAll(/\$\{([^}]*(?:\{[^}]*\}[^}]*)*)\}/g)].map(([, inside]) => inside).join(', ')})`);

/** The names that code makes itself: const a, { b, c: d }, (e, f) => …, function g(h). */
function madeIn(code) {
  const made = new Set();
  const take = (pattern) => {
    for (const [, name] of pattern.replace(/[\p{L}_$][\p{L}\p{N}_$]*\s*:/gu, ' ').replace(/=[^,})]*/g, ' ').matchAll(/([\p{L}_$][\p{L}\p{N}_$]*)/gu)) made.add(name);
  };
  for (const [, pattern] of code.matchAll(/\b(?:const|let|var)\s+(\{[^}]*\}|\[[^\]]*\]|[\p{L}_$][\p{L}\p{N}_$]*)/gu)) take(pattern);
  for (const [, name, given] of code.matchAll(/\bfunction\s*([\p{L}_$][\p{L}\p{N}_$]*)?\s*\(([^)]*)\)/gu)) take(`${name || ''}, ${given}`);
  for (const [, given, one] of code.matchAll(/(?:\(([^()]*)\)|([\p{L}_$][\p{L}\p{N}_$]*))\s*=>/gu)) take(given ?? one);
  for (const [, one] of code.matchAll(/\bcatch\s*\(([^)]*)\)/g)) take(one);
  for (const { names } of importsOf(code)) names.forEach(({ as }) => made.add(as));
  return made;
}

/** The names from kit.js that this code uses and doesn't bring in yet, in order of the alphabet. */
export function usesOf(code) {
  const text = bare(code);
  const made = madeIn(text);
  for (const { names } of importsOf(code)) names.forEach(({ as }) => made.add(as));
  const used = new Set();
  for (const m of text.matchAll(/(\.\.\.)?(?<![\p{L}\p{N}_$.])([\p{L}_$][\p{L}\p{N}_$]*)(\s*:)?/gu)) {
    const [, , name, key] = m;
    if (key && !/\?[^:]*$/.test(text.slice(Math.max(0, text.lastIndexOf('\n', m.index)), m.index))) continue; // ({ title: … }, and not a ? b : c)
    if (KIT.has(name) && !made.has(name)) used.add(name);
  }
  for (const [, name] of text.matchAll(/\.\.\.([\p{L}_$][\p{L}\p{N}_$]*)/gu)) if (KIT.has(name) && !made.has(name)) used.add(name);
  return [...used].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase(), 'en'));
}

/** The example as the whole of a file: with its import line. */
export function wholeOf(code) {
  const names = usesOf(code);
  return names.length ? `import { ${names.join(', ')} } from './kit.js';\n\n${code}` : code;
}

/** The file that an example would go into from here: { name, text }, or null where there are blocks. */
export function targetOf(project, view) {
  const name = (view.tab === 'logic' && view.logic) || view.screen;
  if (/\.js$/.test(name)) return { name, text: project.files[name] ?? '' };
  if (name.includes('.')) return null;
  const logic = project.logic[name];
  if (logic?.use === 'code') return { name, text: logic.text };
  return logic?.blocks ? null : { name, text: '' };
}

/** Code with this at its end, and with everything that it needs brought in: { text, line } with the line where it begins. */
export function withExample(text, code) {
  const own = new Set(functionsIn(text));
  const kept = text.trimEnd();
  const before = kept ? `${kept}\n\n` : '';
  let all = `${before}${code}\n`;
  for (const name of usesOf(code)) {
    if (own.has(name)) continue;
    const change = addImport(all, name);
    if (change) all = all.slice(0, change.from) + change.insert + all.slice(change.to);
  }
  const start = all.length - code.length - 1;
  return { text: all, line: all.slice(0, start).split('\n').length };
}

/** The project with the example in it: { project, line }. */
export function putExample(project, target, code) {
  const { text, line } = withExample(target.text, code);
  return { project: target.name.endsWith('.js') ? setFile(project, target.name, text) : setLogic(project, target.name, { use: 'code', text }), line };
}
