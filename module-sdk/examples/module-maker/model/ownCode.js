// What a screen does in code, in pieces that can be taken out and put to other code: the same as pieces.js does for blocks. It reads the tree, so it is only fetched where there is code.
import { inside, parse, textOf } from '../code/parse.js';
import { addImport, importsOf } from '../code/imports.js';
import { scopeOf } from '../code/scope.js';
import { EVENTS } from './catalogue.js';
import { freeName } from './names.js';
import { piecesOf } from './pieces.js';

const SHARED = './shared.js';
/** The block that says the same as when.opens(…), for describe(). args: what stands in the brackets. */
const SAYS = {
  ...Object.fromEntries(Object.keys(EVENTS).map((event) => [event, ([part]) => ({ type: `when_${event}`, fields: { PART: textOf(part) } })])),
  opens: ([screen]) => ({ type: textOf(screen) === undefined ? 'when_starts' : 'when_opens' }),
  changes: ([data]) => ({ type: 'when_changes', fields: { DATA: textOf(data) } }),
  newDay: () => ({ type: 'when_new_day' }),
  every: ([seconds]) => ({ type: 'when_every', fields: every(seconds) }),
  notesChange: () => ({ type: 'when_notes_change' }),
  noteChange: () => ({ type: 'when_note_change' }),
};
/** 5 * 60 as it stands in the block: 5 minutes. */
function every(node) {
  const [n, ...by] = (function numbers(one) {
    return one?.type === 'BinaryExpression' && one.operator === '*' ? [...numbers(one.left), ...numbers(one.right)] : [one?.value];
  })(node);
  const seconds = by.reduce((a, b) => a * b, 1);
  return { N: n, UNIT: seconds === 3600 ? 'h' : seconds === 60 ? 'm' : 's' };
}
/** when.pressed('add', …) as { event, args }, or null. */
function handlerOf({ type, expression: call }) {
  const { callee } = (type === 'ExpressionStatement' && call.type === 'CallExpression' && call) || {};
  return callee?.type === 'MemberExpression' && callee.object.name === 'when' && Object.hasOwn(SAYS, callee.property.name) ? { event: callee.property.name, args: call.arguments } : null;
}
/** The names that a statement at the top makes. */
function madeBy(node) {
  const made = node.type.startsWith('Export') ? node.declaration : node;
  if (/^(?:Function|Class)Declaration$/.test(made?.type)) return made.id ? [made.id.name] : [];
  const names = (pattern) => (!pattern ? [] : pattern.type === 'Identifier' ? [pattern.name] : pattern.type === 'Property' ? names(pattern.value) : pattern.type === 'AssignmentPattern' ? names(pattern.left) : pattern.type === 'MemberExpression' ? [] : inside(pattern).flatMap(names));
  return made?.type === 'VariableDeclaration' ? made.declarations.flatMap(({ id }) => names(id)) : [];
}
/** What a statement at the top changes: days in days.push('x') and in days.first = 'x'. */
function changedBy({ type, expression }) {
  if (type !== 'ExpressionStatement') return null;
  let node = expression.type === 'AssignmentExpression' ? expression.left : expression.type === 'UpdateExpression' ? expression.argument : expression.type === 'CallExpression' ? expression.callee : null;
  while (node?.type === 'MemberExpression') node = node.object;
  return node?.type === 'Identifier' ? node.name : null;
}
/** Whether it never changes, so that two can share it: a function, or what is written out. (An empty list or object is there to be filled.) */
const isFixed = (node) =>
  !node || ['Literal', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type) || (['ArrayExpression', 'ObjectExpression', 'Property', 'UnaryExpression', 'TemplateLiteral', 'TemplateElement'].includes(node.type) && (/^(?:Array|Object)/.test(node.type) ? inside(node).length > 0 : true) && inside(node).every((one) => isFixed(one) || (node.type === 'Property' && one === node.key)));
const canShare = (node) => {
  const made = node.declaration || node;
  return /^(?:Function|Class)Declaration$/.test(made.type) || (made.type === 'VariableDeclaration' && made.kind === 'const' && made.declarations.every(({ init }) => isFixed(init)));
};

/** Where each statement begins, with the comment right above it, and where it ends. */
function placesOf(code, { body }) {
  return body.map((node, i) => {
    const before = i ? body[i - 1].end : 0;
    const gap = code.slice(before, node.start);
    // (What is behind the statement before it, on the same line, is about that one.)
    const line = i ? gap.indexOf('\n') + 1 : 0;
    const empty = [...gap.replace(/\/\*[^]*?\*\//g, (all) => 'x'.repeat(all.length)).matchAll(/\n[ \t]*(?=\n)/g)].at(-1);
    const from = before + Math.max(line, empty ? empty.index + empty[0].length + 1 : 0);
    const rest = /^[ \t;]*(?:\/\/[^\n]*|\/\*(?:(?!\*\/)[^\n])*\*\/[ \t]*(?=\n|$))?/.exec(code.slice(node.end));
    return { from, to: node.end + rest[0].trimEnd().length };
  });
}
const importLine = (source, names) => {
  const list = names.filter(({ name }) => name !== '*' && name !== 'default').map(({ name, as }) => (name === as ? name : `${name} as ${as}`));
  const others = names.filter(({ name }) => name === '*' || name === 'default').map(({ name, as }) => (name === '*' ? `* as ${as}` : as));
  return [...others.map((one) => `import ${one} from '${source}';`), ...(list.length ? [`import { ${list.join(', ')} } from '${source}';`] : [])].join('\n');
};

/** The pieces of a file, or null when there is a mistake in it. */
export function codePieces(code) {
  const { tree } = parse(code);
  if (!tree) return null;
  const { all, imports, uses } = scopeOf(tree);
  const places = placesOf(code, tree);
  const at = (pos) => tree.body.findIndex((node) => pos >= node.start && pos < node.end);
  const calls = new Map(tree.body.map((_, i) => [String(i), new Set()]));
  for (const { name, node } of all) calls.get(String(at(node.start))).add(name);
  const tops = tree.body.flatMap((node, i) => {
    if (node.type === 'ImportDeclaration') return [];
    const handler = handlerOf(node);
    const block = handler && SAYS[handler.event](handler.args);
    return [{ id: String(i), makes: madeBy(node), block, part: block?.fields?.PART }];
  });
  // What comes with a name: the lines that change it, and the one that gives it to others.
  const makers = new Map(tops.flatMap(({ id, makes }) => makes.map((name) => [name, id])));
  const along = new Map();
  tree.body.forEach((node, i) => {
    const names = node.type === 'ExportNamedDeclaration' && !node.source ? node.specifiers.map(({ local }) => local.name) : handlerOf(node) ? [] : [changedBy(node)];
    for (const maker of names.map((name) => makers.get(name)).filter(Boolean)) along.set(maker, [...(along.get(maker) || []), String(i)]);
  });
  const importsFor = (ids) => {
    const used = new Set([...ids].flatMap((id) => [...calls.get(id)]));
    return importsOf(code).map(({ source, names }) => importLine(source, names.filter(({ as }) => used.has(as)))).filter(Boolean);
  };
  const textOfAll = (ids) => tops.filter(({ id }) => ids.has(id)).map(({ id }) => code.slice(places[id].from, places[id].to).trim());
  return {
    ...piecesOf(tops, calls, {
      along,
      cut: (ids) => ({ use: 'code', text: ids.size ? `${[importsFor(ids).join('\n'), ...textOfAll(ids)].filter(Boolean).join('\n\n')}\n` : '', blocks: null }),
      says: (ids) => ([...ids].every((id) => canShare(tree.body[id])) ? [...importsFor(ids), ...textOfAll(ids)].sort().join('\n') : null),
    }),
    imports, places,
    /** The names that mean something at the top of this file, its own and those of the language. */
    names: new Set([...makers.keys(), ...imports.keys(), ...uses.map(({ name }) => name)]),
    all: new Set([...all.map(({ name }) => name), ...imports.keys()]),
  };
}

/** Whether it does something with all data at once, so that one can't tell which: Object.assign(data, …) or data[name]. */
export function takesAllData(code) {
  const { tree } = parse(code);
  if (!tree) return false;
  const { all, imports, made } = scopeOf(tree);
  return all.some(({ name, node, parents }) => {
    if (imports.get(name)?.name !== 'data' || made.get(name).length > 1) return false;
    const { type, object, computed, property, id } = parents.at(-1);
    if (type === 'MemberExpression' && object === node) return computed && textOf(property) === undefined;
    return !(type === 'VariableDeclarator' && id.type === 'ObjectPattern' && id.properties.every((one) => one.type === 'Property' && !one.computed));
  });
}

const edited = (code, edits) => edits.sort((a, b) => b.from - a.from).reduce((text, { from, to, insert }) => text.slice(0, from) + insert + text.slice(to), code);

/** A name of this file becomes another one, that isn't in it yet. To others it is known by the new name, too; what is imported is still called the same where it is from. */
export function renameOwn(code, from, to) {
  const { tree } = parse(code);
  const { all, imports } = scopeOf(tree);
  const edits = all.filter(({ name }) => name === from).map(({ node, parents }) => {
    const [outer, next] = [parents.at(-1), parents.at(-2)];
    const property = outer?.type === 'Property' ? outer : outer?.type === 'AssignmentPattern' && outer.left === node && next?.type === 'Property' ? next : null;
    if (outer?.type === 'ExportSpecifier') return { from: outer.start, to: outer.end, insert: outer.exported.name === from ? to : `${to} as ${code.slice(outer.exported.start, outer.exported.end)}` };
    return { from: node.start, to: node.end, insert: property?.shorthand ? `${from}: ${to}` : to };
  });
  const brought = imports.get(from)?.node;
  if (brought) edits.push({ from: brought.start, to: brought.end, insert: brought.type === 'ImportSpecifier' ? `${code.slice(brought.imported.start, brought.imported.end)} as ${to}` : brought.type === 'ImportNamespaceSpecifier' ? `* as ${to}` : to });
  return edited(code, edits);
}

/** Code that uses functions of "shared" which have another name now. names: Map of name -> the new one. */
export function withImports(code, names) {
  const { tree } = parse(code);
  if (!tree) return code;
  const edits = [];
  const spaces = new Set();
  for (const node of tree.body.filter(({ source }) => source?.value === SHARED)) {
    for (const one of node.specifiers || []) {
      if (one.type === 'ImportNamespaceSpecifier') spaces.add(one.local.name);
      const [name, as] = one.type === 'ImportSpecifier' ? [one.imported, one.local] : one.type === 'ExportSpecifier' ? [one.local, one.exported] : [];
      if (names.has(name?.name)) edits.push({ from: one.start, to: one.end, insert: `${names.get(name.name)} as ${as.name}` });
    }
  }
  for (const { name, parents } of scopeOf(tree).all) {
    const member = parents.at(-1);
    if (spaces.has(name) && member?.type === 'MemberExpression' && !member.computed && names.has(member.property.name)) edits.push({ from: member.property.start, to: member.property.end, insert: names.get(member.property.name) });
  }
  return edited(code, edits);
}

/** As joinBlocks() of pieces.js: { text, names }. mine may have a mistake in it, theirs can't. */
export function joinCode(mine, theirs, { avoid = new Set(), taken = [] } = {}) {
  const here = codePieces(mine) || { makers: new Map(), imports: new Map(importsOf(mine).flatMap(({ source, names }) => names.map(({ name, as }) => [as, { source, name }]))), names: new Set(mine.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu)), all: new Set() };
  const names = new Map();
  let now = codePieces(theirs);
  const isSame = (name) => {
    const [a, b] = [here.imports.get(name), now.imports.get(name)];
    if (a || b) return a ? a.source === b?.source && a.name === b.name : b.source === './kit.js' && !here.makers.has(name); // (it was only forgotten there)
    const said = now.says(now.used([now.makers.get(name)]));
    return said !== null && here.makers.has(name) && here.says(here.used([here.makers.get(name)])) === said;
  };
  for (let name; (name = [...now.imports.keys(), ...now.makers.keys()].find((one) => (here.names.has(one) ? !isSame(one) : avoid.has(one)))); ) {
    const to = freeName(name, [name, ...here.names, ...here.all, ...now.all, ...avoid, ...taken]);
    if (now.makers.has(name)) names.set(name, to);
    theirs = renameOwn(theirs, name, to);
    now = codePieces(theirs);
  }
  if (!mine.trim()) return { text: theirs, names };
  // What is left of it, without its imports and what is here already.
  const gone = [...importsOf(theirs), ...[...now.makers].filter(([name]) => here.makers.has(name)).map(([, id]) => now.places[id])].sort((a, b) => b.from - a.from);
  const rest = gone.reduce((text, { from, to }) => text.slice(0, from) + text.slice(to), theirs).replace(/\n{3,}/g, '\n\n').trim();
  const isUsed = codePieces(rest).all;
  let text = mine.trim() && rest ? `${mine.trimEnd()}\n\n${rest}\n` : rest ? `${rest}\n` : mine;
  for (const { source, names: brought } of importsOf(theirs)) {
    for (const { name, as } of brought.filter((one) => isUsed.has(one.as))) {
      const others = importsOf(text);
      const isWhole = name === '*' || name === 'default';
      const line = `${importLine(source, [{ name, as }])}\n`;
      const edit = !isWhole ? addImport(text, name, source, as) : others.some((i) => i.names.some((one) => one.as === as)) ? null : { from: others.at(-1)?.to ?? 0, to: others.at(-1)?.to ?? 0, insert: others.length ? `\n${line.trimEnd()}` : `${line}\n` };
      if (edit) text = edited(text, [edit]);
    }
    if (!brought.length && !importsOf(text).some((i) => i.source === source)) text = `import '${source}';\n${text}`;
  }
  return { text, names };
}
