import { expect, it } from 'vitest';
import { resultOf } from './result.js';
import { atScreens } from './atScreens.js';
import { ICONS } from './testing.js';

const at = (files, before = {}) => atScreens(files, { screens: ['main', 'book', 'day'], before });

it('brings what runs when a screen opens to that screen', () => {
  const pressed = "when.pressed('add', () => go('book'));";
  const opens = (name, code = "data.draft = ''") => `when.opens('${name}', () => ${code});`;
  expect(at({ 'main.js': `${pressed}\n\n// A new one\n${opens('book')}\n\n${opens('day')}`, 'day.js': 'let n = 0;' })).toEqual({ 'main.js': pressed, 'book.js': `// A new one\n${opens('book')}\n`, 'day.js': `let n = 0;\n\n${opens('day')}\n` });
  // (Those of the whole module, of this screen and of one that isn't there are at their place.)
  for (const code of ["when.opens(() => load());\nfunction load() {}", opens('main'), opens('gone')]) expect(at({ 'main.js': code })).toEqual({ 'main.js': code });
  // (What it needs of its file keeps it there, unless that is shared.)
  const load = 'function load() {}';
  expect(at({ 'main.js': `${opens('book', 'load()')}\n${load}` })['book.js']).toBe(undefined);
  expect(at({ 'shared.js': `${opens('book', 'load()')}\n${load}` })).toEqual({ 'shared.js': load, 'book.js': `${opens('book', 'load()')}\n` });
  expect(at({ 'shared.js': `${opens('book', 'load()')}\n${load}`, 'book.js': load })['book.js']).toBe(load);
  expect(at({ 'shared.js': `${opens('book', 'n += 1')}\nlet n = 0;` })['book.js']).toBe(undefined);
  // (It was so before anybody changed it.)
  expect(at({ 'main.js': `${pressed}\n${opens('book')}` }, { 'main.js': opens('book') })['book.js']).toBe(undefined);
});
it('so that all of it can be blocks', async () => {
  const files = {
    'module.json': JSON.stringify({ name: 'Books', summary: 'What I read', places: { page: ['main', 'book'] }, data: { draft: 'text' } }),
    'main.json': JSON.stringify({ title: 'Books', parts: [{ type: 'button', name: 'add', text: 'Add' }] }),
    'book.json': JSON.stringify({ title: 'Book', parts: [{ type: 'textField', name: 'title', data: 'draft' }] }),
    'main.js': "when.pressed('add', () => go('book'));\n\nwhen.opens('book', () => reset('draft'));",
  };
  const { project, left, notes } = await resultOf(files, { icons: ICONS });
  expect([project.logic.main.use, project.logic.book.use, left, notes]).toEqual(['blocks', 'blocks', [], []]);
});
