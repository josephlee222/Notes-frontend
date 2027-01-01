import { describe, expect, it } from 'vitest';
import * as guide from '../guide/data/index.js';
import { setFile, setLogic } from '../model/project.js';
import { putMadeUp, withMadeUp } from '../model/testing.js';
import { completionsAt } from './complete.js';
import { chainBefore, objectAt } from './known.js';
import { GUIDE, sample } from './sample.js';

const project = sample();
/** The code with | where the cursor is. */
const at = (marked, more = {}) => {
  const pos = marked.indexOf('|');
  const code = marked.slice(0, pos) + marked.slice(pos + 1);
  return completionsAt({ code, pos, project, name: 'main', guide: GUIDE, ...more });
};
const labels = (marked, more) => at(marked, more)?.options.map((o) => o.label) ?? null;
const option = (marked, label) => at(marked).options.find((o) => o.label === label);

describe('what can go on', () => {
  it('in texts that are names', () => {
    expect(labels("part('|')", { where: 'text' })).toEqual(['heading', 'title', 'add', 'list', 'remove', 'done', 'about']);
    expect(labels("when.pressed('a|', () => {})")).toEqual(['title', 'add', 'list', 'remove', 'about']);
    expect(labels("when.edited('|')")).toEqual(['title', 'done']);
    expect(option("part('|')", 'add').detail).toBe('Button “Add”');
    expect(labels("go('|")).toEqual(['main', 'book']);
    expect(labels("when.changes('|")).toEqual(['glasses', 'goal', 'draft', 'week', 'books']);
    expect(labels("data['|")).toContain('glasses');
    expect(labels("sorted(data.books, '|")).toEqual(['title', 'pages', 'done']);
    expect(labels("part('add').set({ text: 'x', look: '|")).toEqual(['filled', 'tonal', 'outlined', 'text']);
    expect(at("toast('|', 1)", { where: 'text' })).toBe(null);
    expect(labels("toast('Re|')", { where: 'text' })).toEqual(['Remove']);
    const own = setLogic(project, 'main', { use: 'code', text: "toast('Removed (1)');" });
    expect(labels("toast('Rem|oved (1)')", { where: 'text', project: own })).toEqual(['Remove']);
    expect(at("const a = 'x|'", { where: 'text' })).toBe(null);
    expect(at('// when.|', { where: 'comment' })).toBe(null);
  });
  it('in imports', () => {
    const p = setFile(project, 'week.js', 'export const week = 1, x = 2;\nexport function days() {}\n');
    expect(labels("import { a } from '|'", { project: p })).toEqual(['./kit.js', './shared.js', './week.js']);
    expect(labels("import { data, | } from './kit.js'")).not.toContain('data');
    expect(labels("import { | } from './kit.js'")).toContain('toast');
    expect(labels("import { | } from './week.js'", { project: p })).toEqual(['week', 'days']);
  });
  it('after a dot', () => {
    expect(labels('data.|')).toEqual(['glasses', 'goal', 'draft', 'week', 'books']);
    expect(labels('await notes.cr|')).toEqual(['create', 'list']);
    expect(option('notes.|', 'create').insert).toBe('create({ ${} })');
    expect(labels("part('title').|")).toEqual(['hide', 'value']);
    expect(labels("part('add').|")).toEqual(['hide']);
    expect(option('when.|', 'pressed').insert).toContain("pressed('${}', () => {");
    expect(labels('data.books.|')).toContain('push');
    expect(labels('data.draft.|')).toContain('trim');
    expect(labels('data.glasses.|')).toEqual(['toFixed']);
    expect(labels('const a = 1.|')).toBe(null);
    expect(labels('Math.|')).toContain('round');
    expect(labels('whatever.|')).toBe(null);
    expect(labels('// It begins here.\nwhen.|')).toContain('pressed');
    expect(labels("/* Don't. */ data.|")).toContain('glasses');
    expect(labels("fetch('https://a.b/c'); data.|")).toContain('glasses');
  });
  it('knows the fields of things', () => {
    const fields = ['title', 'pages', 'done'];
    expect(labels('data.books[0].|')).toEqual(fields);
    expect(labels('data.books.at(-1).|')).toEqual(fields);
    expect(labels('data.books.filter((book) => book.|')).toEqual(fields);
    expect(labels('data.books\n  .filter((a) => a.done)\n  .map((b) => b.|')).toEqual(fields);
    expect(labels('for (const book of data.books) {\n  toast(book.|')).toEqual(fields);
    expect(labels("const book = data.books.find((b) => b.title === 'a');\nbook.|")).toEqual(fields);
    expect(labels("const book = find(data.books, 'title', 'a');\nbook.|")).toEqual(fields);
    expect(labels("when.pressed('remove', async (item, index) => {\n  item.|")).toEqual(fields);
    expect(labels("when.pressed('list', (item) => item.|")).toEqual(fields);
    expect(labels("when.edited('done', (value, item) => {\n  item.|")).toEqual(fields);
    expect(labels("const note = await notes.create({ title: 'a' });\nnote.|")).toBe(null);
    expect(labels('data.books[0].title.|')).toContain('trim');
    expect(labels("const book = 1;\nfunction f(book) {\n  book.|")).toBe(null);
  });
  it('knows what goes into an object', () => {
    expect(labels('await notes.create({ |')).toEqual(['title', 'content']);
    expect(labels("await notes.create({ title: 'a', c|")).toEqual(['content']);
    expect(option('notes.create({ |', 'title').text).toBe('title: ');
    expect(labels('data.books.push({ title: data.draft, |')).toEqual(['pages', 'done']);
    expect(labels("part('add').set({ |")).toContain('look');
    expect(labels('notes.create({ title: da|')).toContain('data');
  });
  it('by name, with what has to be imported', () => {
    expect(option('to|', 'toast')).toMatchObject({ import: ['toast', './kit.js'], insert: "toast('${}')", kind: 'call' });
    expect(option("import { toast } from './kit.js';\nto|", 'toast').import).toBe(undefined);
    expect(option('cl|', 'clear')).toMatchObject({ import: ['clear', './shared.js'] });
    expect(option('gl|', 'glasses')).toMatchObject({ text: 'data.glasses', import: ['data', './kit.js'] });
    // (The same when the name before the dot was written out by hand.)
    expect(option('notes.cr|', 'create').import).toEqual(['notes', './kit.js']);
    expect(option('data.|', 'glasses').import).toEqual(['data', './kit.js']);
    expect(option("import { notes } from './kit.js';\nnotes.cr|", 'create').import).toBe(undefined);
    expect(at('const data = { a: 1 };\ndata.|')).toBe(null);
    expect(labels('const other = 1;\nfunction late() {}\n(one, { two }) => {\n  o|')).toEqual(expect.arrayContaining(['other', 'one', 'two', 'late', 'const']));
    expect(at('const gl|')).toBe(null);
    expect(at('const a = 1;\n|')).toBe(null);
    expect(labels('|', { explicit: true })).toContain('when');
  });
  it('is there at once, also with a picture pasted into the code', () => {
    const began = performance.now();
    expect(labels(`const cat = 'data:image/png;base64,${'iVBORw0KGgo'.repeat(20000)}';\nconst week = 7;\nwe|`)).toContain('week');
    expect(performance.now() - began).toBeLessThan(1500);
  });
});

describe('the chain before a dot', () => {
  const chain = (code) => chainBefore(code, code.length)?.steps;
  it('is read from its end', () => {
    expect(chain("x = part('a).b').set({ a: ')' })")).toEqual([{ name: 'part', args: "'a).b'" }, { name: 'set', args: "{ a: ')' }" }]);
    expect(chain('if (data.books[0]?.title')).toEqual([{ name: 'data' }, { name: 'books' }, { index: '0' }, { name: 'title' }]);
    expect(chain('(await notes.get(1))')).toEqual([{ group: 'await notes.get(1)' }]);
    expect(chain('...list')).toEqual([{ name: 'list' }]);
    expect(chain(')')).toBeFalsy();
  });
  it('tells which call an object is for', () => {
    const code = 'a.b(x, { one: 1, two: f(2), ';
    expect(objectAt(code, code.length)).toMatchObject({ callee: 'a.b', place: 1, keys: ['one', 'two'] });
    expect(objectAt('if (x) { ', 9)).toBe(null);
    expect(objectAt('a({ b: ', 7)).toBe(null);
  });
});

describe('with parts that can do more', () => {
  withMadeUp();
  const all = (marked) => labels(marked, { project: putMadeUp(project), guide });
  it('offers those that something can happen to', () => {
    expect([all("when.done('|')"), all("when.moved('|')")]).toEqual([['rest'], ['board']]);
    expect(option('when.|', 'pressed').insert).not.toContain('moved');
    expect(at('when.|', { guide }).options.find((o) => o.label === 'moved').insert).toContain("moved('${}', (item, column, before) => {");
  });
  it('offers what each can be told', () => {
    const more = (name) => all(`part('${name}').|`).filter((label) => ['start', 'pause', 'reset', 'open', 'value'].includes(label)).sort();
    expect([more('rest'), more('second'), more('add'), more('title'), more('boxes')]).toEqual([['pause', 'reset', 'start', 'value'], ['open'], [], ['value'], []]);
  });
  it('knows the thing on a card', () => {
    const fields = ['title', 'pages', 'done'];
    expect([all("when.moved('board', (item, column) => {\n  item.|"), all("when.pressed('board', (one) => one.|")]).toEqual([fields, fields]);
  });
});
