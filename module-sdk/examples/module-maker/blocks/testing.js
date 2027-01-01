// For the tests: blocks written in few words, and their code run with everything around it but the app.
import { parse } from 'acorn';
import { EVENTS } from '../model/catalogue.js';
import { addData, addScreen, newPart, newProject, putPart, setBar } from '../model/project.js';
import * as kit from '../made/kit.js';
import { begin, data } from '../made/data.js';

let count = 0;
/** b('say', { TEXT: 'Hello' }): what is written in capitals is a field, and a room where it is a block or a list of blocks. */
export function b(type, all = {}, more = {}) {
  const block = { type, id: `${type}-${++count}`, ...more };
  for (const [key, value] of Object.entries(all)) {
    if (value && typeof value === 'object') (block.inputs ||= {})[key] = { block: Array.isArray(value) ? stack(value) : value };
    else (block.fields ||= {})[key] = value;
  }
  return block;
}
/** Blocks under each other, as one. */
export const stack = ([first, ...rest]) => (first ? { ...first, ...(rest.length && { next: { block: stack(rest) } }) } : undefined);
export const under = (top, ...blocks) => stack([top, ...blocks]);
export const savedAs = (...tops) => ({ blocks: { languageVersion: 0, blocks: tops.map((top, i) => ({ x: 0, y: i * 100, ...top })) } });
export const data_ = (name) => b('data', { DATA: name });
export const n = (NUM) => b('number', { NUM });
export const txt = (TEXT) => b('text', { TEXT });
export const words = (TEXT) => b('words', { TEXT });
export const item = (USE = 'item') => b('name', { USE });

/** A water tracker with a list of books and a second screen for one of them. */
export function project() {
  let p = newProject({ name: 'Water' });
  const add = (name, field) => (p = addData(p, name, field).project);
  add('glasses', { kind: 'number', start: 3 });
  add('goal', { kind: 'number', start: 8 });
  add('week', { kind: 'list', start: [6, 8, 7] });
  add('tags', { kind: 'list', start: ['tea', 'milk'] });
  add('books', { kind: 'records', fields: { title: { kind: 'text' }, done: { kind: 'yesno' }, pages: { kind: 'number' } }, start: [{ id: 'a', title: 'Snow Country', done: true, pages: 175 }, { id: 'b', title: 'Kitchen', done: false, pages: 152 }] });
  add('draft', { kind: 'text', start: 'Momo' });
  add('loud', { kind: 'yesno' });
  add('day', { kind: 'date', start: '2026-12-30' });
  const put = (type, name, props, to = {}) => (p = putPart(p, { ...newPart(p, type, props), name }, { screen: 'main', ...to }));
  put('button', 'add', { text: 'Add a glass' });
  put('textField', 'title', { label: 'A new book', data: 'draft' });
  put('list', 'list', { items: 'books', opens: 'book' });
  put('checkbox', 'done', { label: '{title}', data: 'item.done' }, { inside: 'list' });
  put('iconButton', 'remove', { label: 'Delete' }, { inside: 'list' });
  put('list', 'shopping', { items: 'tags' });
  put('button', 'cross', { text: 'Gone' }, { inside: 'shopping' });
  p = addScreen(p, 'page', 'Book').project;
  p = putPart(p, { ...newPart(p, 'button', { text: 'Read' }), name: 'read' }, { screen: 'book' });
  return setBar(p, 'main', [{ name: 'about', label: 'About' }]);
}

const AS = { ecmaVersion: 'latest', sourceType: 'module' };
/** The names that code uses without having them from anywhere. */
export function unknownNames(text) {
  const names = new Set();
  const has = new Set(['console', 'Promise', 'setTimeout', 'Math', 'Number', 'String', 'Boolean', 'Date', 'undefined']);
  (function look(node, up, key) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach((one) => look(one, up, key));
    if (node.type === 'Identifier') {
      const named = (up.type === 'MemberExpression' && key === 'property' && !up.computed) || (up.type === 'Property' && key === 'key') || up.type === 'ImportSpecifier';
      if (up.type === 'ImportSpecifier' && key === 'local') has.add(node.name);
      if ((up.type === 'VariableDeclarator' && key === 'id') || key === 'params' || key === 'param' || (key === 'id' && up.type === 'FunctionDeclaration') || up.type === 'ArrayPattern') has.add(node.name);
      if (!named) names.add(node.name);
    }
    for (const [inner, child] of Object.entries(node)) if (child && typeof child === 'object') look(child, node, inner);
  })(parse(text, AS), {}, '');
  return [...names].filter((name) => !has.has(name));
}

const AsyncFunction = (async () => {}).constructor;
/**
 * Run the code of a file. Gives { press(part, item), edit(part, value, item), fire(kind, …given), did, data, exports }: did is all that it asked of what is around it, in order:
 * ['toast', 'Hello'] . answers: what confirm, ask and choose give back, by name.
 */
export async function run(code, { answers = {}, shared = {}, note, given, screen = 'main', notes = [] } = {}) {
  begin(project().data);
  const did = [];
  const on = [];
  const tell = (name, give) => (...args) => {
    did.push([name, ...args.map((a) => (a && typeof a === 'object' && !Array.isArray(a) ? { ...a } : a))]);
    return typeof give === 'function' ? give(...args) : give;
  };
  const later = (name, give) => tell(name, async (...args) => (typeof give === 'function' ? give(...args) : give));
  const parts = {};
  const part = (name) => (parts[name] ||= { value: undefined, ...Object.fromEntries(['show', 'hide', 'enable', 'disable', 'set', 'focus', 'start', 'pause', 'reset', 'open'].map((what) => [what, tell(`${name}.${what}`)])) });
  const around = {
    when: Object.fromEntries([...Object.keys(EVENTS), 'changes', 'opens', 'newDay', 'every', 'notesChange', 'noteChange'].map((kind) => [kind, (...args) => on.push({ kind, name: args.length > 1 ? args[0] : '', fn: args.at(-1) })])),
    ...Object.fromEntries(['confirm', 'ask', 'choose', 'tell'].map((name) => [name, later(name, answers[name])])),
    ...Object.fromEntries(['toast', 'go', 'back', 'copyText'].map((name) => [name, tell(name)])),
    part, screen: () => screen, note: () => note, given: () => given,
    notes: {
      list: later('notes.list', () => ({ notes, total: notes.length })),
      get: later('notes.get', (id) => ({ ...notes.find((one) => one.id === id), content: 'old' })),
      create: later('notes.create', (fields) => ({ id: 'new', ...fields })),
      update: later('notes.update', (id, fields) => ({ id, ...fields })),
      updateMany: later('notes.updateMany', {}),
      change: async (one, edit) => void did.push(['notes.change', one.id, edit(one)]),
    },
    labels: { list: later('labels.list', [{ name: 'Travel', count: 2 }, { name: 'Food', count: 1 }]) },
    ui: { openNote: later('ui.openNote'), close: later('ui.close') },
    block: { update: later('block.update') },
    context: () => ({ code: 'old text', editable: true }),
  };
  const files = { './kit.js': { ...kit, ...around }, './shared.js': shared };
  const body = code
    .replace(/^import \{ (.*) \} from '(.*)';$/gm, (_, names, from) => `const { ${names.replace(/ as /g, ': ')} } = files['${from}'];`)
    .replace(/^export ((?:async )?function (\S+?)\()/gm, 'exported.$2 = $2;\n$1');
  const exported = {};
  // oxlint-disable-next-line no-new-func
  await new AsyncFunction('files', 'exported', 'console', body)(files, exported, { log: tell('log'), error: tell('error') });
  const fire = (kind, ...args) => Promise.all(on.filter((h) => h.kind === kind).map((h) => h.fn(...args)));
  return {
    did, data, parts, exports: exported, on, fire,
    press: (name, ...args) => Promise.all(on.filter((h) => h.kind === 'pressed' && h.name === name).map((h) => h.fn(...args))),
    edit: (name, ...args) => Promise.all(on.filter((h) => h.kind === 'edited' && h.name === name).map((h) => h.fn(...args))),
  };
}
