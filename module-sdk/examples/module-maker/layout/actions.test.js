import { describe, expect, test } from 'vitest';
import { allParts, newProject } from '../model/project.js';
import { addNew, canStep, giveList, moveIn, moveOut, neighbour, paste, placeFor, remove, step } from './actions.js';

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
test('copied parts get names of their own', () => {
  const made = paste(project, project.screens.main.parts[1], { screen: 'main' });
  expect(tree(made.project)).toBe('title card[text row[add undo]] end card2[text2 row2[add2 undo2]]');
  expect(made.name).toBe('card2');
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
