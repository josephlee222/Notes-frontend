import { beforeAll, describe, expect, test } from 'vitest';
import { allParts, newProject } from '../model/project.js';
import { withMadeUp } from '../model/testing.js';
import { addNew, canStep, giveList, moveIn, moveOut, neighbour, paste, pasteAt, placeFor, remove, step } from './actions.js';

const part = (type, name, parts) => ({ type, name, props: {}, ...(parts && { parts }) });
const project = newProject({ screens: { main: { title: '', bar: [], parts: [part('heading', 'title'), part('card', 'card', [part('text', 'text'), part('row', 'row', [part('button', 'add'), part('button', 'undo')])]), part('text', 'end')] } } });
const tree = (p) => (function go(parts) { return parts.map((one) => (one.parts ? `${one.name}[${go(one.parts)}]` : one.name)).join(' '); })(p.screens.main.parts);

test('where a new one goes', () => {
  expect(placeFor(project, 'main', null)).toEqual({ screen: 'main' });
  expect(placeFor(project, 'main', 'add')).toEqual({ screen: 'main', inside: 'row', at: 1 });
  expect(placeFor(project, 'main', 'card')).toEqual({ screen: 'main', inside: 'card' });
  expect(placeFor(project, 'main', 'gone')).toEqual({ screen: 'main' });
  const wide = (name, type) => placeFor(project, 'main', name, type);
  expect(wide('add', 'chart')).toEqual({ screen: 'main', inside: 'card', at: 2 });
  expect(wide('add', 'text')).toEqual({ screen: 'main', inside: 'row', at: 1 });
  for (const name of ['add', 'text', 'card']) expect(wide(name, 'card')).toEqual({ screen: 'main', inside: undefined, at: 2 });
  expect(wide('row', 'card')).toEqual({ screen: 'main', inside: 'row' });
  expect(wide('title', 'card')).toEqual({ screen: 'main', inside: undefined, at: 1 });
  const made = addNew(project, { type: 'button' }, placeFor(project, 'main', 'add'), (text) => text.toUpperCase());
  expect(tree(made.project)).toBe('title card[text row[add button undo]] end');
  expect(allParts(made.project.screens.main.parts).find((p) => p.name === made.name).props.text).toBe('BUTTON');
});
test('a list that gets its data shows something of it', () => {
  const data = { books: { kind: 'records', start: [], fields: { pages: { kind: 'number' }, title: { kind: 'text' } } }, tags: { kind: 'list', start: [] }, count: { kind: 'number', start: 0 } };
  const bare = { ...project, data, screens: { main: { title: '', bar: [], parts: [part('list', 'list', []), part('list', 'full', [part('button', 'go')])] } } };
  const inList = (items, name = 'list') => allParts(giveList(bare, name, items).screens.main.parts).find((p) => p.name === name);
  expect(inList('books')).toMatchObject({ props: { items: 'books' }, parts: [{ type: 'text', props: { text: '{title}' } }] });
  expect(inList('tags').parts.map((p) => p.props.text)).toEqual(['{item}']);
  for (const items of ['', 'book', 'count', "where(books, 'pages', 3)"]) expect(inList(items).parts).toEqual([]);
  expect(inList('').props).toEqual({});
  expect(tree(giveList(bare, 'full', 'books'))).toBe('list[] full[go]');
});
test('a board that gets its data knows where its cards keep their column', () => {
  const records = (fields) => ({ kind: 'records', start: [], fields: Object.fromEntries(Object.entries(fields).map(([name, kind]) => [name, { kind }])) });
  const data = { tasks: records({ title: 'text', done: 'yesno' }), plans: records({ Status: 'text', name: 'text' }), odd: records({ state: 'number' }), tags: { kind: 'list', start: [] } };
  const bare = { ...project, data, screens: { main: { title: '', bar: [], parts: [part('board', 'board', [])] } } };
  const given = (items, from = bare) => {
    const made = giveList(from, 'board', items);
    const { props, parts } = made.screens.main.parts[0];
    return [props.field, parts.map((one) => one.props.text).join(), Object.keys(made.data[items]?.fields || {}).join()];
  };
  expect(given('tasks')).toEqual(['state', '{title}', 'title,done,state']);
  expect(given('plans')).toEqual(['Status', '{name}', 'Status,name']);
  expect(given('odd')).toEqual(['state2', '{state}', 'state,state2']);
  expect(given('tags')).toEqual([undefined, '{item}', '']);
  // (Another list: what its column was called stays when that is there, too.)
  expect(given('tasks', giveList(bare, 'board', 'plans'))).toEqual(['state', '{name}', 'title,done,state']);
  expect(given('tasks', giveList(bare, 'board', 'tasks'))).toEqual(['state', '{title}', 'title,done,state']);
});
test('copied parts get names of their own', () => {
  const made = paste(project, project.screens.main.parts[1], { screen: 'main' });
  expect(tree(made.project)).toBe('title card[text row[add undo]] end card2[text2 row2[add2 undo2]]');
  expect(made.name).toBe('card2');
});
test('where a copied one goes', () => {
  const at = (name) => pasteAt(project, 'main', name, 'card');
  expect([at(null), at('add'), at('card'), at('title')]).toEqual([{ screen: 'main' }, { screen: 'main', inside: 'row', at: 1 }, { screen: 'main', inside: undefined, at: 2 }, { screen: 'main', inside: undefined, at: 1 }]);
  const empty = { ...project, screens: { main: { title: '', bar: [], parts: [part('card', 'card', [])] } } };
  expect(pasteAt(empty, 'main', 'card', 'text')).toEqual({ screen: 'main', inside: 'card' });
});
test('what is selected after one is gone', () => {
  expect(remove(project, 'add').name).toBe('undo');
  expect(remove(project, 'undo').name).toBe('add');
  const one = remove(remove(project, 'add').project, 'undo');
  expect(one.name).toBe('row');
  expect(remove(newProject({ screens: { main: { parts: [part('text', 'a')] } } }), 'a').name).toBe(null);
});
describe('moving', () => {
  test('up, down, in and out', () => {
    expect(tree(step(project, 'undo', 1).project)).toBe('title card[text row[add] undo] end');
    expect(tree(moveOut(project, 'text').project)).toBe('title card[row[add undo]] text end');
    expect(tree(moveOut(project, 'title').project)).toBe(tree(project));
    expect(tree(moveIn(project, 'end').project)).toBe('title card[text row[add undo] end]');
    expect(tree(moveIn(project, 'title').project)).toBe('card[title text row[add undo]] end');
    expect([canStep(project, 'title', -1), canStep(project, 'title', 1), canStep(project, 'end', 1), canStep(project, 'undo', 1)]).toEqual([false, true, false, true]);
  });
});
test('the arrows', () => {
  const go = (name, way) => neighbour(project, 'main', name, way);
  expect([go(null, 'down'), go(null, 'up')]).toEqual(['title', 'end']);
  expect([go('title', 'down'), go('card', 'in'), go('add', 'out'), go('title', 'out'), go('title', 'in')]).toEqual(['card', 'text', 'row', null, 'title']);
  expect([go('undo', 'down'), go('add', 'up'), go('end', 'down')]).toEqual(['end', 'row', 'end']);
});

describe('parts that are only in some', () => {
  withMadeUp();
  let boxes;
  beforeAll(() => (boxes = newProject({ screens: { main: { title: '', bar: [], parts: [part('heading', 'title'), part('boxes', 'boxes', [part('box', 'a', [part('text', 'text')]), part('box', 'b', [])])] } } })));
  const added = (type, name, panes) => tree(addNew(boxes, { type }, placeFor(boxes, 'main', name, type, panes)).project);
  test('a new one goes beside the one that is selected, and others into that which shows', () => {
    expect(added('box', 'text')).toBe('title boxes[a[text] box[] b[]]');
    expect(added('box', 'boxes')).toBe('title boxes[a[text] b[] box[]]');
    expect(added('box', 'title')).toBe('title box[] boxes[a[text] b[]]');
    expect(added('button', 'boxes')).toBe('title boxes[a[text button] b[]]');
    expect(added('button', 'boxes', { boxes: 'b' })).toBe('title boxes[a[text] b[button]]');
    expect(added('button', 'b')).toBe('title boxes[a[text] b[button]]');
    expect(added('boxes', 'title')).toBe('title boxes2[box[] box2[]] boxes[a[text] b[]]');
  });
  test('what they begin with is in the words of the language', () => {
    const made = addNew(boxes, { type: 'boxes', props: {} }, { screen: 'main' }, (text) => `${text}!`);
    expect(allParts(made.project.screens.main.parts).filter((p) => p.props.title).map((p) => p.props.title)).toEqual(['One!', 'Two!']);
  });
  test('a copied one goes beside one of its kind', () => {
    const copied = (name, type, panes) => tree(paste(boxes, part(type, 'copy', []), pasteAt(boxes, 'main', name, type, panes)).project);
    expect(copied('text', 'box')).toBe('title boxes[a[text] copy[] b[]]');
    expect(copied('boxes', 'box')).toBe('title boxes[a[text] b[] copy[]]');
    expect(copied('b', 'card')).toBe('title boxes[a[text] b[copy[]]]');
    expect(copied('a', 'card', { boxes: 'b' })).toBe('title boxes[a[text] b[copy[]]]');
  });
  test('the arrow to what is inside goes to the one that shows', () => {
    const go = (name, panes) => neighbour(boxes, 'main', name, 'in', panes);
    expect([go('boxes', { boxes: 'b' }), go('boxes', {}), go('boxes'), go('a', { boxes: 'b' })]).toEqual(['b', 'a', 'a', 'text']);
  });
  test('the last one stays, and the steps of each', () => {
    const one = remove(boxes, 'a');
    expect([one.name, remove(one.project, 'b')]).toEqual(['b', null]);
    expect([canStep(boxes, 'a', -1), canStep(boxes, 'a', 1), canStep(boxes, 'b', 1), canStep(boxes, 'text', 1)]).toEqual([false, true, false, true]);
    expect(tree(moveOut(boxes, 'text').project)).toBe('title boxes[a[] b[]] text');
    expect(moveOut(boxes, 'a').project).toBe(boxes);
    expect(tree(moveIn(boxes, 'title', { boxes: 'b' }).project)).toBe('boxes[a[text] b[title]]');
    expect(tree(moveIn(boxes, 'b').project)).toBe('title boxes[a[text] b[]]');
  });
});
