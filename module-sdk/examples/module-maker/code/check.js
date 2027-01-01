// What can be told about code without running it: whether it can be read, names that aren't there, and what doesn't work in a module. In plain words, with what to do.
//
//   checkCode(code, { project, name, guide }) -> [{ from, to, severity: 'error' | 'warning' | 'info', message, fix?, more? }]
//     name     what the code is: a screen, 'shared' or a file ('week.js')
//     guide    what guide/data/index.js has (loadGuide() of names.js). Without it nothing is said about the names of kit.js
//     fix      { label, changes } changes the code: [{ from, to, insert }]. Or { label, run(project) => project } the project. more: others like it
//   syntaxOf(code) -> { line, column, text, from, to, fix? } or null
import { t } from '../../../kit/texts.js';
import { canDo, canHappen, EVENTS, eventsOf } from '../model/catalogue.js';
import { functionsIn } from '../model/logic.js';
import { addData, allParts } from '../model/project.js';
import { tooEarly } from './early.js';
import { addImport } from './imports.js';
import { indexOf, isGlobal, nearest, ownFunctions } from './names.js';
import { parse, textOf } from './parse.js';
import { scopeOf } from './scope.js';
import { syntaxOf } from './syntax.js';
import { wrongHere } from './sandbox.js';
import { pathOf, wrongImport } from './transform.js';

export { syntaxOf };

const KIT = './kit.js';
/** The parts and the buttons in the bar, by name: Map of name -> { name, type, … }; a bar button has no type. */
function partsByName(project) {
  const all = new Map();
  for (const screen of Object.values(project.screens)) for (const part of [...allParts(screen.parts), ...screen.bar]) all.set(part.name, part);
  return all;
}
/** What kind of data this is used as: data.week.push(…) -> 'list'. */
function kindFrom(node, parents) {
  const parent = parents.at(-1);
  const value = parent?.type === 'AssignmentExpression' && parent.left === node ? parent.right : null;
  if (parent?.type === 'UpdateExpression' || (value && /^[-*/]=|^\+=/.test(parent.operator) && typeof value.value !== 'string')) return 'number';
  if (parent?.type === 'MemberExpression' && /^(?:push|unshift|splice|map|filter|forEach|length|at|find|slice)$/.test(parent.property.name)) return parent.property.name === 'push' && parents.at(-2)?.arguments?.[0]?.type === 'ObjectExpression' ? 'records' : 'list';
  if (value?.type === 'ArrayExpression') return value.elements[0]?.type === 'ObjectExpression' ? 'records' : 'list';
  if (typeof value?.value === 'string' || value?.type === 'TemplateLiteral') return 'text';
  if (typeof value?.value === 'boolean') return 'yesno';
  return 'number';
}

/** What to say of when.pressed('title', …) where that can't happen to the part. */
const neverRuns = (event, name) =>
  ({
    pressed: t("“{name}” can't be pressed, so this never runs", { name }),
    edited: t('Nothing can be filled in at “{name}”, so this never runs', { name }),
    done: t("“{name}” isn't a timer, so this never runs", { name }),
    moved: t('“{name}” has no cards to move, so this never runs', { name }),
  })[event];

export function checkCode(code, { project, name, guide } = {}) {
  const wrong = syntaxOf(code);
  if (wrong) return [{ from: wrong.from, to: wrong.to, severity: 'error', message: wrong.text, ...(wrong.fix && { fix: wrong.fix }) }];
  const { tree } = parse(code);
  const found = [];
  const say = (severity, { start, end }, message, ...fixes) => {
    const [fix, ...more] = fixes.filter(Boolean);
    found.push({ from: start, to: end, severity, message, ...(fix && { fix }), ...(more.length && { more }) });
  };
  const index = indexOf(guide);
  const { made, imports, uses, all } = scopeOf(tree);
  const parts = partsByName(project);
  const own = ownFunctions(project, name);
  const replace = (node, insert) => ({ label: t('Write {name}', { name: insert }), changes: [{ from: node.start, to: node.end, insert }] });
  const bring = (one, source = KIT) => ({ label: t('Import it'), changes: [addImport(code, one, source)].filter(Boolean) });

  // ---- What is brought in
  const file = name?.includes('.') ? name : `${name}.js`;
  const files = new Set(['kit.js', 'project.js', 'words.js', 'shared.js', ...Object.keys(project.screens).map((s) => `${s}.js`), ...Object.keys(project.files)]);
  for (const node of tree.body) {
    const source = node.source?.value;
    if (source == null) continue;
    const path = pathOf(file, source);
    if (!path || !files.has(path)) {
      const near = path && nearest(path, files);
      say('error', node.source, wrongImport(source), near && { label: t('Write {name}', { name: near }), changes: [{ from: node.source.start + 1, to: node.source.end - 1, insert: `./${near}` }] });
      continue;
    }
    if (!node.specifiers || path === 'project.js' || path === 'words.js') continue;
    const has = path === 'kit.js' ? index?.tops : path === file ? null : functionsOf(project, path);
    if (!has) continue;
    for (const s of node.specifiers) {
      const wanted = s.type === 'ImportSpecifier' ? s.imported : s.type === 'ExportSpecifier' ? s.local : null;
      const word = wanted?.name ?? wanted?.value;
      if (!wanted || has.has(word) || word === 'default') continue;
      const near = nearest(word, has.keys());
      say('error', wanted, t('{file} has no “{name}”', { file: path, name: word }), near && !made.has(near) && replace(wanted, near));
    }
  }

  // ---- Names that aren't there
  const told = new Set();
  for (const { name: word, node, parents } of uses) {
    const parent = parents.at(-1);
    const called = parent?.type === 'CallExpression' && parent.callee === node;
    if (told.has(word) || (parent?.type === 'UnaryExpression' && parent.operator === 'typeof')) continue;
    const entry = index?.tops.get(word);
    // (Some of the kit's names are also names of the browser: screen.width is that one, screen() is ours.)
    if (index?.tops.has(word) && (!isGlobal(word, true) || (called && entry?.kind !== 'value'))) {
      told.add(word);
      say('error', node, t('“{name}” has to be imported from kit.js', { name: word }), bring(word));
    } else if (own.has(word)) {
      told.add(word);
      say('error', node, t('“{name}” has to be imported from {file}', { name: word, file: own.get(word).slice(2) }), bring(word, own.get(word)));
    } else if (!isGlobal(word) && index) {
      told.add(word);
      if (Object.hasOwn(project.data, word)) {
        // (In { glasses } it is the name of the field, too.)
        const short = parent?.type === 'Property' && parent.shorthand;
        const changes = [...bring('data').changes, { from: node.start, to: node.start, insert: short ? `${word}: data.` : 'data.' }];
        say('error', node, t('“{name}” is in the data. In code that is data.{name}', { name: word }), { label: t('Write {name}', { name: `data.${word}` }), changes });
      } else if (parts.has(word) && parent?.type === 'MemberExpression') {
        const insert = `part('${word}')`;
        say('error', node, t("“{name}” is a part. In code that is part('{name}')", { name: word }), { label: t('Write {name}', { name: insert }), changes: [...bring('part').changes, { from: node.start, to: node.end, insert }] });
      } else {
        const near = nearest(word, [...made.keys(), ...index.tops.keys(), ...own.keys()]);
        say('error', node, t('There is no “{name}” here', { name: word }), near && replace(node, near));
      }
    }
  }

  // ---- What is asked of the project: parts, screens, data
  const ofKit = (word) => (made.has(word) ? made.get(word).length === 1 && imports.get(word)?.source === KIT && imports.get(word).name === word : !isGlobal(word, index?.tops.has(word)));
  const lookFor = (node, names, text) => {
    const word = textOf(node);
    if (word == null || names.has(word)) return word;
    const near = nearest(word, names.keys());
    say('error', node, text(word), near && { label: t('Write {name}', { name: `'${near}'` }), changes: [{ from: node.start + 1, to: node.end - 1, insert: near }] });
    return null;
  };
  const noPart = (word) => t('There is no part called “{name}”', { name: word });
  const noScreen = (word) => t('There is no screen called “{name}”', { name: word });
  const noData = (word) => t('There is no data called “{name}”', { name: word });
  const screens = new Map(Object.entries(project.screens));
  const data = new Map(Object.entries(project.data));
  for (const { name: word, node, parents } of all) {
    const parent = parents.at(-1);
    if (!/^(?:data|part|go|when|reset)$/.test(word) || !ofKit(word)) continue;
    if (word === 'data') {
      if (parent?.type !== 'MemberExpression' || parent.object !== node) continue;
      const field = parent.computed ? textOf(parent.property) : parent.property.name;
      if (field == null || data.has(field)) continue;
      const near = nearest(field, data.keys());
      const kind = kindFrom(parent, parents.slice(0, -1));
      say('error', parent.property, noData(field), near && (parent.computed ? replace(parent.property, `'${near}'`) : replace(parent.property, near)), {
        label: t('Add it to the data'),
        run: (p) => addData(p, field, { kind }).project,
      });
      continue;
    }
    if (word === 'when' && parent?.type !== 'MemberExpression') continue;
    const call = word === 'when' ? parents.at(-2) : parent;
    const callee = word === 'when' ? parent : node;
    if (call?.type !== 'CallExpression' || call.callee !== callee) continue;
    const [first] = call.arguments;
    const what = word === 'when' ? parent.property.name : word;
    if (what === 'part') {
      const part = parts.get(lookFor(first, parts, noPart));
      const then = parents.at(-2);
      const does = then?.type === 'MemberExpression' && then.object === call && !then.computed && then.property.name;
      if (part && does && !canDo(part.type, does)) say('error', then.property, does === 'open' ? t("“{name}” isn't a tab, so it can't be opened", { name: part.name }) : t("“{name}” isn't a timer, so this does nothing", { name: part.name }));
    } else if (what === 'go' || (what === 'opens' && call.arguments.length > 1)) lookFor(first, screens, noScreen);
    else if (what === 'changes' || what === 'reset') lookFor(first, data, noData);
    else if (what in EVENTS) {
      const part = parts.get(lookFor(first, parts, noPart));
      if (!part || canHappen(part.type, what)) continue;
      const other = eventsOf(part.type)[0]?.event;
      say('warning', first, neverRuns(what, part.name), other && { label: t('Write {name}', { name: `when.${other}` }), changes: [{ from: parent.property.start, to: parent.property.end, insert: other }] });
    }
  }

  // ---- What kit.js has under a name: notes.creat()
  for (const { name: word, node, parents } of index ? all : []) {
    if (!ofKit(word)) continue;
    const isCall = parents.at(-1)?.type === 'CallExpression' && parents.at(-1).callee === node;
    const has = index.members.get(isCall ? `${word}()` : word);
    const member = parents.at(isCall ? -2 : -1);
    if (!has || member?.type !== 'MemberExpression' || member.computed || member.object !== (isCall ? parents.at(-1) : node)) continue;
    const field = member.property.name;
    if (has.some(({ name: one }) => one === field)) continue;
    const near = nearest(field, has.map(({ name: one }) => one));
    say('error', member.property, t('{thing} has no “{name}”', { thing: isCall ? `${word}(…)` : word, name: field }), near && replace(member.property, near));
  }

  // ---- Slips that the language lets through
  for (const { name: word, node, parents } of all) {
    const parent = parents.at(-1);
    const puts = (parent?.type === 'AssignmentExpression' && parent.left === node) || parent?.type === 'UpdateExpression';
    const [one, ...others] = made.get(word) || [];
    if (!puts || others.length || !['const', 'import'].includes(one?.kind)) continue;
    if (one.kind === 'import') say('error', node, t("“{name}” comes from another file and can't be changed here", { name: word }));
    else say('error', node, t("“{name}” is made with const, so it can't change", { name: word }), { label: t('Make it with let'), changes: [{ from: one.statement.start, to: one.statement.start + 5, insert: 'let' }] });
  }
  wrongHere(tree, { project, made, say, code, bring, hasKit: !!index });
  tooEarly(tree, { all, ofKit, say, code, data, bring: () => (made.has('when') ? [] : bring('when').changes) });
  return found.sort((a, b) => a.from - b.from);
}

/** What a file of the project gives to others, or null when that can't be told. */
function functionsOf(project, path) {
  const name = path.replace(/\.js$/, '');
  const code = project.files[path] ?? (project.logic[name]?.use === 'code' ? project.logic[name].text : null);
  if (code == null || /^export\s*(?:\{|\*|default|class|var)/m.test(code) || /^export[^;\n]*,/m.test(code)) return null;
  return new Map(functionsIn(code).map((one) => [one, true]));
}
