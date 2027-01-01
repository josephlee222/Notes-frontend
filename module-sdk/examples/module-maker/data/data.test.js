import { describe, expect, it } from 'vitest';
import { addData, newPart, newProject, putPart, renameData, setLogic } from '../model/project.js';
import { codeWith, renameField } from './fields.js';
import { hiddenNames, nameOf, saveData, withoutData } from './saveData.js';
import { blocksWith, linesWith, usesOf } from './uses.js';
import { convert, linesOf, listFrom, numberFrom, shaped, startText } from './values.js';

function library() {
  let p = newProject({ name: 'Books' });
  ({ project: p } = addData(p, 'goal', { kind: 'number', start: 8 }));
  ({ project: p } = addData(p, 'title', { kind: 'text' }));
  ({ project: p } = addData(p, 'books', { kind: 'records', fields: { title: { kind: 'text' }, done: { kind: 'yesno' }, pages: { kind: 'number' } } }));
  p = putPart(p, newPart(p, 'text', { text: '{sum(books, "pages")} of {goal} pages' }), { screen: 'main' });
  p = putPart(p, newPart(p, 'list', { items: 'sorted(books, "pages")', only: 'pages > goal', sortBy: 'pages', opens: 'book' }), { screen: 'main' });
  p = putPart(p, newPart(p, 'checkbox', { label: '{title}', data: 'item.done', note: '{pages} pages' }), { screen: 'main', inside: 'list' });
  p = { ...p, screens: { ...p.screens, book: { title: '{given.title}', parts: [{ type: 'text', name: 'about', props: { text: '{given.pages} pages, {title}' } }], bar: [{ name: 'bar', label: 'Until {goal}' }], search: 'title' } }, places: { page: { screens: ['main', 'book'] } } };
  return { ...p, words: { ja: { '{pages} pages': '{pages}ページ' } } };
}

describe('where data is used', () => {
  it('is found in the parts, the screens and the app bar', () => {
    const uses = usesOf(library(), 'goal');
    expect(uses.map((u) => [u.kind, u.name])).toEqual([['part', 'text'], ['part', 'list'], ['bar', 'bar']]);
    expect(uses[0].at).toEqual({ tab: 'layout', screen: 'main', part: 'text' });
  });
  it('is not a field of a thing with the same name', () => {
    expect(usesOf(library(), 'title').map((u) => u.name)).toEqual(['book', 'about']);
    expect(usesOf(library(), 'books').map((u) => u.name)).toEqual(['text', 'list']);
  });
  it('is found in code, with its lines', () => {
    const code = "// data.goal\nimport { data } from './kit.js';\ndata.goal += 1;\nreset('goal');\nconst { goal, books } = data;\ntoast('{goal} glasses');\nmydata.goal; data.goals; data['goal'];\nwhen.changes(\"goal\", () => {});\nconst x = { data: goal };";
    expect(linesWith(code, 'goal')).toEqual([3, 4, 5, 6, 7, 8]);
    expect(linesWith("[...data.goal];\nmy.data.goal;\nt('{goal} to go', { goal: 3 });\ndata?.['goal'];", 'goal')).toEqual([1, 4]);
    const p = setLogic(library(), 'main', { use: 'code', text: code });
    expect(usesOf(p, 'goal').at(-1)).toMatchObject({ kind: 'code', name: 'main', count: 6, at: { tab: 'logic', screen: 'main', logic: null, reveal: { line: 3 } } });
  });
  it('is found in blocks', () => {
    const saved = { blocks: { blocks: [{ type: 'x', id: 'a', fields: { DATA: 'goal' }, next: { block: { type: 'y', id: 'b', fields: { TEXT: 'Only {goal + 1}' }, inputs: { V: { block: { type: 'sum', id: 'c', fields: { SUM: 'goals' } } } } } } }] } };
    expect(blocksWith(saved, 'goal')).toEqual(['a', 'b']);
    expect(usesOf(setLogic(library(), 'shared', { blocks: saved }), 'goal').at(-1)).toMatchObject({ kind: 'blocks', name: 'shared', count: 2, at: { logic: 'shared', reveal: { block: 'a' } } });
  });
});

describe('a field with another name', () => {
  it('is changed wherever a thing of the list is drawn', () => {
    const p = renameField(library(), 'books', 'pages', 'length');
    const [text, list] = p.screens.main.parts;
    expect(text.props.text).toBe('{sum(books, "length")} of {goal} pages');
    expect(list.props).toMatchObject({ items: 'sorted(books, "length")', only: 'length > goal', sortBy: 'length' });
    expect(list.parts[0].props).toMatchObject({ note: '{length} pages', data: 'item.done' });
    expect(p.words.ja).toEqual({ '{length} pages': '{length}ページ' });
    expect(p.screens.book.parts[0].props.text).toBe('{given.length} pages, {title}');
  });
  it('leaves data of that name alone', () => {
    const p = renameField(library(), 'books', 'title', 'name');
    expect(p.screens.main.parts[1].parts[0].props.label).toBe('{name}');
    expect(p.screens.book.title).toBe('{given.name}');
    expect(p.screens.book.parts[0].props.text).toBe('{given.pages} pages, {title}');
    expect(renameField(library(), 'books', 'done', 'read').screens.main.parts[1].parts[0].props.data).toBe('item.read');
  });
  it('says which code has to be looked at', () => {
    const p = setLogic(library(), 'main', { use: 'code', text: "data.books.push({ title: '' }); // pages" });
    expect(codeWith(p, 'title')).toEqual(['main']);
    expect(codeWith(p, 'pages')).toEqual([]);
    expect(codeWith(setLogic(library(), 'main', { use: 'code', text: "toast('{title} is gone', { item })" }), 'title')).toEqual(['main']);
  });
});

describe('start values', () => {
  it('are read from a field', () => {
    expect([numberFrom('2,5'), numberFrom(''), numberFrom('-3'), numberFrom('ten'), numberFrom('－１２．５')]).toEqual([2.5, 0, -3, null, -12.5]);
    expect(listFrom('6\n8,5\n\n7 ')).toEqual([6, 8.5, 7]);
    expect(listFrom('Pizza\n 12 eggs ')).toEqual(['Pizza', '12 eggs']);
    expect(listFrom('007\n1')).toEqual(['007', '1']);
    expect(linesOf([1, 'a'])).toBe('1\na');
  });
  it('go along to another kind as far as they can', () => {
    expect(convert(8, 'number', 'text')).toBe('8');
    expect(convert(0, 'number', 'text')).toBe('');
    expect(convert('12 ', 'text', 'number')).toBe(12);
    expect(convert('a\nb', 'text', 'list')).toEqual(['a', 'b']);
    expect(convert(['a', 'b'], 'list', 'records')).toEqual([{ title: 'a' }, { title: 'b' }]);
    expect(convert([{ title: 'a', n: 2 }], 'records', 'list')).toEqual(['a']);
    expect(convert(true, 'yesno', 'number')).toBe(1);
    expect(convert('2026-12-30', 'text', 'date')).toBe('2026-12-30');
    expect(convert('soon', 'text', 'date')).toBe('');
  });
  it('have the fields that the things have now', () => {
    const before = { title: { kind: 'text' }, pages: { kind: 'text' } };
    expect(shaped([{ title: 'A', pages: '12', old: 1 }, {}], [{ name: 'name', was: 'title', kind: 'text' }, { name: 'pages', was: 'pages', kind: 'number' }, { name: 'done', kind: 'yesno' }], before)).toEqual([
      { name: 'A', pages: 12, done: false },
      { name: '', pages: 0, done: false },
    ]);
  });
  it('read well in few words', () => {
    expect([startText({ kind: 'number', start: 8 }), startText({ kind: 'text', start: 'Small' }), startText({ kind: 'list', start: [1, 2] }), startText({ kind: 'records', start: [{}], fields: { a: {} } })]).toEqual(['8', '“Small”', '2 numbers', '1 thing']);
  });
});

describe('saving data', () => {
  it('makes names that sums can use', () => {
    expect(nameOf('Glasses drunk')).toEqual({ name: 'glassesDrunk', wrong: '' });
    expect(nameOf('goal', ['goal'])).toEqual({ name: 'goal', wrong: 'There is one with this name already' });
    expect(nameOf('item').wrong).toMatch('something else');
    expect(nameOf('12').wrong).toMatch('letters');
    expect(nameOf('目標')).toEqual({ name: '目標', wrong: '' });
  });
  it('puts a new one in', () => {
    const p = saveData(library(), { name: 'week', kind: 'list', start: [1], daily: true });
    expect(p.data.week).toEqual({ kind: 'list', start: [1], keep: 'person', daily: true });
  });
  it('changes one with its name and its fields, also when two change places', () => {
    const fields = [{ name: 'pages', was: 'title', kind: 'text' }, { name: 'title', was: 'pages', kind: 'number' }, { name: 'since', kind: 'date' }];
    const p = saveData(library(), { was: 'books', name: 'shelf', kind: 'records', keep: 'open', fields, things: [{ pages: 'A', title: 2, since: '' }, { id: 's1', pages: 'B', title: 3, since: '' }] });
    expect(Object.keys(p.data)).toEqual(['goal', 'title', 'shelf']);
    expect(p.data.shelf).toEqual({ kind: 'records', keep: 'open', start: [{ id: 's2', pages: 'A', title: 2, since: '' }, { id: 's1', pages: 'B', title: 3, since: '' }], fields: { pages: { kind: 'text' }, title: { kind: 'number' }, since: { kind: 'date' } } });
    const [text, list] = p.screens.main.parts;
    expect(text.props.text).toBe('{sum(shelf, "title")} of {goal} pages');
    expect(list.props.sortBy).toBe('title');
    expect(list.parts[0].props).toMatchObject({ label: '{pages}', note: '{title} pages' });
  });
  it('knows which name would be that of a field where it is used', () => {
    const p = putPart(library(), newPart(library(), 'text', { text: '{title}: {pages} of {goal}' }), { screen: 'main', inside: 'list' });
    const goal = { was: 'goal', kind: 'number', start: 8 };
    expect(['pages', 'goal', 'most', 'books'].map((name) => hiddenNames(p, { ...goal, name }))).toEqual([['pages'], [], [], []]);
    // (Where no list shows it, it can be called so.)
    expect(hiddenNames(p, { was: 'title', name: 'done', kind: 'text', start: '' })).toEqual([]);
    const books = (...fields) => hiddenNames(p, { was: 'books', name: 'books', kind: 'records', fields: fields.map(([name, was]) => ({ name, was, kind: 'text' })) });
    expect([books(['title', 'title'], ['goal', 'pages']), books(['title', 'title'], ['pages', 'pages'], ['goal']), books(['title', 'title'], ['most', 'pages'], ['books'])]).toEqual([['goal'], ['goal'], []]);
    // In blocks, too.
    const pressed = setLogic(library(), 'main', { use: 'blocks', blocks: { blocks: { blocks: [{ type: 'when_pressed', id: 'a', fields: { PART: 'list' }, next: { block: { type: 'say', id: 'b', inputs: { TEXT: { block: { type: 'words', id: 'c', fields: { TEXT: '{goal}' } } } } } } }] } } });
    expect(hiddenNames(pressed, { ...goal, name: 'done' })).toEqual(['done']);
  });
  it('takes one away with the search that wrote into it', () => {
    expect(withoutData(library(), 'title').screens.book.search).toBeUndefined();
  });
});

describe('a field gets another name in the blocks', () => {
  const block = (type, fields, more = {}) => ({ type, id: type, fields, ...more });
  const withBlocks = (data, ...blocks) => ({ ...newProject({ name: 'Books' }), data, logic: { main: { use: 'blocks', text: '', blocks: { blocks: { languageVersion: 0, blocks } } } } });
  const books = { kind: 'records', start: [], keep: 'person', fields: { title: { kind: 'text' }, pages: { kind: 'number' } } };
  const after = (p) => renameField(p, 'books', 'title', 'name').logic.main.blocks.blocks.blocks;

  it('where they name the list, and in what "add to" asks for', () => {
    const add = block('add_thing', { DATA: 'books' }, { inputs: { FIELD_title: { shadow: { type: 'text', id: 't' } }, FIELD_pages: {} }, extraState: { fields: ['title', 'pages'] } });
    const [added, removed] = after(withBlocks({ books }, add, block('remove_where', { DATA: 'books', FIELD: 'title' })));
    expect(Object.keys(added.inputs)).toEqual(['FIELD_name', 'FIELD_pages']);
    expect(added.extraState).toEqual({ fields: ['name', 'pages'] });
    expect(removed.fields).toEqual({ DATA: 'books', FIELD: 'name' });
  });

  it('in words about what was pressed or whose turn it is, and only there', () => {
    const words = (id, TEXT, next) => block('words', { TEXT }, { id, ...(next && { next: { block: next } }) });
    const pressed = (PART, next) => block('when_pressed', { PART }, { next: { block: next } });
    const loop = block('for_each', { VAR: 'item' }, { inputs: { LIST: { block: block('sorted', {}, { inputs: { LIST: { block: block('data', { DATA: 'books' }) } } }) }, DO: { block: words('c', 'Read {title}') } } });
    let p = withBlocks({ books, title: { kind: 'text', start: '' } }, pressed('remove', words('a', '{title} was deleted', block('sum', { SUM: 'item.title + title' }))), pressed('add', words('b', '{title} was added', loop)));
    p = putPart(p, newPart(p, 'list', { items: 'books' }), { screen: 'main' });
    p = putPart(p, { ...newPart(p, 'button'), name: 'remove' }, { screen: 'main', inside: 'list' });
    p = putPart(p, { ...newPart(p, 'button'), name: 'add' }, { screen: 'main' });
    p = { ...p, words: { ja: { '{title} was deleted': '{title}を削除', '{title} was added': '{title}を追加' } } };
    const texts = (now) => [...JSON.stringify(now.logic.main.blocks).matchAll(/"(?:TEXT|SUM)":"([^"]*)"/g)].map((m) => m[1]);
    const field = renameField(p, 'books', 'title', 'name');
    expect(texts(field)).toEqual(['{name} was deleted', 'item.name + name', '{title} was added', 'Read {name}']);
    expect(field.words.ja).toEqual({ '{name} was deleted': '{name}を削除', '{title} was added': '{title}を追加' });
    // (And the other way round: the data that is called the same.)
    const data = renameData(p, 'title', 'wanted');
    expect(texts(data)).toEqual(['{title} was deleted', 'item.title + title', '{wanted} was added', 'Read {title}']);
    expect(data.words.ja).toMatchObject({ '{title} was deleted': '{title}を削除', '{wanted} was added': '{wanted}を追加' });
    expect(usesOf(p, 'title')).toMatchObject([{ kind: 'blocks', count: 1, at: { reveal: { block: 'b' } } }]);
  });

  it('but not in those of another list', () => {
    const add = block('add_thing', { DATA: 'films' }, { inputs: { FIELD_title: {} }, extraState: { fields: ['title'] } });
    const blocks = [add, block('remove_where', { DATA: 'films', FIELD: 'title' }), block('field', { FIELD: 'title' })];
    expect(after(withBlocks({ books, films: structuredClone(books) }, ...blocks))).toEqual(blocks);
  });
});
