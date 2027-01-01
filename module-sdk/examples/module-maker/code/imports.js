// What a file brings in from others. This works on the text, not on a tree: names are added while the rest of the code isn't finished yet.

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LINES = /^[ \t]*import\s*(?:([^'"]*?)\s*from\s*)?(['"])([^'"\n]+)\2[ \t]*;?/gm;
/** Comments as spaces, so that what is in them doesn't count and everything else stays at its place. */
const bare = (code) => code.replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`|\/\*[^]*?\*\/|\/\/[^\n]*/g, (all) => (all[0] === '/' ? all.replace(/[^\n]/g, ' ') : all));

/** All import lines: [{ from, to, source, names: [{ name, as }], list: [from, to] of what is between { and } or null }]. */
export function importsOf(code) {
  return [...bare(code).matchAll(LINES)].map((m) => {
    const [all, what = '', , source] = m;
    const open = all.indexOf('{');
    const close = all.indexOf('}', open);
    const names = [];
    if (open >= 0) {
      for (const one of all.slice(open + 1, close).split(',')) {
        const [, name, as] = /^\s*([\p{L}\p{N}_$]+)(?:\s+as\s+([\p{L}\p{N}_$]+))?\s*$/u.exec(one) || [];
        if (name) names.push({ name, as: as || name });
      }
    }
    for (const [, star, one] of what.replace(/\{[^}]*\}/, '').matchAll(/(\*\s*as\s+)?([\p{L}_$][\p{L}\p{N}_$]*)/gu)) names.push({ name: star ? '*' : 'default', as: one });
    return { from: m.index + all.search(/\S/), to: m.index + all.length, source, names, list: open >= 0 ? [m.index + open + 1, m.index + close] : null };
  });
}

/** The names that are there by an import: Map of name -> where from ('./kit.js'). */
export const importedNames = (code) => new Map(importsOf(code).flatMap(({ source, names }) => names.map(({ as }) => [as, source])));

/** The change that brings in this name too: { from, to, insert }, or null when it is there. as: what it is called in this file. */
export function addImport(code, wanted, source = './kit.js', as = wanted) {
  const all = importsOf(code);
  if (all.some((i) => i.names.some((one) => one.as === as))) return null;
  const name = as === wanted ? wanted : `${wanted} as ${as}`;
  const line = all.find((i) => i.source === source && i.list);
  if (!line) {
    // The kit comes first, other files after the last one that is there. Without any: at the very beginning.
    const text = `import { ${name} } from '${source}';\n`;
    const at = !all.length ? 0 : source === './kit.js' ? all[0].from : all.at(-1).to;
    if (!all.length) return { from: 0, to: 0, insert: `${text}${code && !/^\s*\n/.test(code) ? '\n' : ''}` };
    return source === './kit.js' ? { from: at, to: at, insert: text } : { from: at, to: at, insert: `\n${text.trimEnd()}` };
  }
  const [from, to] = line.list;
  const list = code.slice(from, to);
  if (!line.names.length) return { from, to, insert: ` ${name} ` };
  // In order of the alphabet where the others are, else at the end.
  const pieces = [...list.matchAll(/[^\s,][^,]*/g)];
  const words = pieces.map(([piece]) => piece.trim());
  const isSorted = words.every((word, i) => !i || words[i - 1].toLowerCase() <= word.toLowerCase());
  const next = isSorted ? pieces.find(([piece]) => piece.toLowerCase() > name.toLowerCase()) : null;
  const between = /\n/.test(list) ? `,\n${/\n([ \t]*)\S/.exec(list)?.[1] ?? '  '}` : ', ';
  if (next) return { from: from + next.index, to: from + next.index, insert: name + between };
  const last = pieces.at(-1);
  const end = from + last.index + last[0].trimEnd().length;
  return { from: end, to: end, insert: between + name };
}

/** In code that imports a file, that file's new name: './week.js' -> './days.js'. Gives the code. */
export const renameImports = (code, from, to) => code.replace(new RegExp(`(\\b(?:from|import)\\s*\\(?\\s*)(['"])\\.\\/${escape(from)}\\2`, 'g'), (_, before, quote) => `${before}${quote}./${to}${quote}`);
/** Whether code imports this file. */
export const doesImport = (code, file) => importsOf(code).some(({ source }) => source === `./${file}`) || new RegExp(`\\bimport\\s*\\(\\s*['"]\\./${escape(file)}['"]`).test(bare(code));
