import { expect, it } from 'vitest';
import { problemsOf } from '../model/problems.js';
import { filesOf } from './files.js';
import { projectFrom } from './read.js';
import { ICONS } from './testing.js';

// As a real one came: the screen is called members, and its code people.
const part = (type, name, more) => ({ type, name, ...more });
const screen = (...parts) => JSON.stringify({ title: 'A', parts });
const MODULE = {
  'module.json': JSON.stringify({ name: 'Trip', summary: 'Who pays', places: { page: ['main', 'members'] }, data: { people: { kind: 'list' }, newPerson: { kind: 'text' } } }),
  'main.json': screen(part('button', 'open', { text: 'People', opens: 'members' })),
  'members.json': screen(part('textField', 'personField', { data: 'newPerson' }), part('button', 'addPerson', { text: 'Add' })),
};
const PEOPLE = "when.pressed('addPerson', () => add());\nwhen.pressed('personField', () => add());\nfunction add() {\n  data.people.push(data.newPerson);\n  reset('newPerson');\n}";
const read = (files, options) => {
  const { project, notes } = projectFrom({ ...MODULE, ...files }, { icons: ICONS, languages: ['en'], ...options });
  const codes = Object.fromEntries(Object.entries(filesOf(project)).filter(([name]) => name.endsWith('.js')));
  return { project, codes, notes: notes.map(({ file, text, level }) => [file, text, level]), problems: problemsOf(project).map(({ text }) => text) };
};

it('goes to the screen that it is for', () => {
  expect(read({ 'people.js': PEOPLE })).toMatchObject({ codes: { 'members.js': PEOPLE }, notes: [['members.js', 'Has the code of people.js', 'hint']], problems: [] });
  expect(Object.keys(read({ 'people.js': PEOPLE }).codes)).toEqual(['members.js']);
});
it('is gone once it came again under the right name', () => {
  const now = read({ 'people.js': PEOPLE, 'members.js': PEOPLE.replace('function add() {', "function add() {\n  if (empty(data.newPerson)) return;") });
  expect(now).toMatchObject({ notes: [], problems: [] });
  expect(Object.keys(now.codes)).toEqual(['members.js']);
  expect(now.codes['members.js'].match(/addPerson/g)).toHaveLength(1);
  // (What isn't there stays.)
  const { codes } = read({ 'people.js': PEOPLE, 'members.js': "when.pressed('personField', () => reset('newPerson'));" });
  expect(codes).toEqual({ 'members.js': `when.pressed('personField', () => reset('newPerson'));\n\n${PEOPLE.split('\n').toSpliced(1, 1).join('\n\n').replace(/\n\n(?= |\})/g, '\n')}` });
});
it('joins what is there already, and is shared when it is for several screens or for none', () => {
  expect(read({ 'members.js': 'when.opens(() => add());\nfunction add() {}', 'people.js': PEOPLE }).codes['members.js']).toMatch(/^when\.opens\(\(\) => add\(\)\);[^]*when\.pressed\('addPerson', \(\) => add2\(\)\)/);
  const all = `${PEOPLE}\nwhen.pressed('open', () => toast('Hello'));`;
  expect(read({ 'app.js': all, 'shared.js': 'function more() {}' })).toMatchObject({ codes: { 'shared.js': `function more() {}\n\n${all}`.replaceAll('function', 'export function') }, notes: [['shared.js', 'Has the code of app.js', 'hint']] });
  expect(Object.keys(read({ 'start.js': 'when.opens(() => {});' }).codes)).toEqual(['shared.js']);
});
it('stays where it is when it is a file of its own, or was there before', () => {
  expect(read({ 'week.js': 'export const week = 7;', 'main.js': "import { week } from './week.js';\nwhen.pressed('open', () => toast(week));" }).codes['week.js']).toBe('export const week = 7;');
  expect(read({ 'people.js': "export function add() {}\nwhen.pressed('addPerson', add);", 'main.js': "import { add } from './people.js';\nwhen.opens(() => add());" }).codes['people.js']).toContain('addPerson');
  const { project } = read({});
  const base = { ...project, files: { 'people.js': "when.pressed('addPerson', () => {});" } };
  expect(read({ 'people.js': PEOPLE }, { base }).codes).toEqual({ 'people.js': PEOPLE.replace('function', 'export function') });
});
it('does nothing for a part while nobody brings it in', () => {
  const { project } = read({});
  const nothing = 'Nothing happens when it is pressed';
  expect(problemsOf({ ...project, files: { 'people.js': PEOPLE } }).map(({ text }) => text)).toContain(nothing);
  const logic = { main: { use: 'code', text: "import './app.js';" } };
  expect(problemsOf({ ...project, logic, files: { 'people.js': PEOPLE, 'app.js': "import './people.js';" } }).map(({ text }) => text)).not.toContain(nothing);
});
