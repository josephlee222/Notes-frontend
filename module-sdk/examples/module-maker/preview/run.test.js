import { describe, expect, it } from 'vitest';
import { marks } from '../code/marks.js';
import { prepare } from '../code/transform.js';
import { addData, addPlace, addScreen, newProject, putPart, setFields, setLogic, setPicture } from '../model/project.js';
import { labelOf, languageFor, languagesOf, makeRun } from './run.js';

const tools = { kit: 'export const start = () => {}, data = {}, when = {};', styles: 'body {}', prepare };
const base = setFields(newProject(), { id: 'water', name: 'Water', language: 'en', languages: ['ja'], words: { ja: { Water: '水', Add: '追加' } } });
const withCode = (text) => setLogic(putPart(base, { type: 'button', name: 'add', props: { text: 'Add' } }, { screen: 'main' }), 'main', { use: 'code', text });
const run = (project, more) => makeRun(project, { place: 'page', language: 'en', ...tools, ...more });

describe('what the preview runs', () => {
  it('has each script after the ones that it needs, and none of the others', () => {
    const made = run(addPlace(withCode("import { when } from './kit.js';\nwhen.x;"), 'panel'));
    const paths = made.scripts.map((s) => s.path);
    expect(paths.at(-1)).toBe('page.js');
    expect(paths.indexOf('kit.js')).toBeLessThan(paths.indexOf('main.js'));
    expect(paths).not.toContain('panel.js');
    expect(made).toMatchObject({ entry: 'page.js', lang: 'en', title: 'Water', slot: { type: 'page' }, module: { id: 'water' }, place: 'page' });
  });
  it('is the same as long as nothing in it changed', () => {
    const one = withCode('1;');
    expect(run({ ...one }).key).toBe(run(one).key);
    expect(run(withCode('2;')).key).not.toBe(run(one).key);
    expect(run(one, { language: 'ja' }).key).not.toBe(run(one).key);
    expect(run(setFields(one, { name: 'Tea' })).key).not.toBe(run(one).key);
  });
  it('says where the code is not right', () => {
    const { error } = run(withCode('const a = 1;\nif (a {'));
    expect(error).toMatchObject({ path: 'main.js', line: 2 });
    expect(error.text).toMatch(/./);
  });
  it('speaks the language that is asked for', () => {
    expect(run(base, { language: 'ja' })).toMatchObject({ lang: 'ja', title: '水', label: '水' });
    const long = run(base, { language: 'x-long', long: { Water: '[Wãtér ··]' } });
    expect(long).toMatchObject({ lang: 'en', title: '[Wãtér ··]' });
    expect(long.scripts.find((s) => s.path === 'words.js').parts.join('')).toContain('[Wãtér ··]');
  });
  it('brings its pictures along', () => {
    const project = setPicture(setFields(base, { styles: '' }), 'cat.webp', 'data:image/webp;base64,AAAA');
    const made = run(project);
    expect(made.pictures).toEqual({ 'pictures/cat.webp': 'data:image/webp;base64,AAAA' });
    expect(made.scripts.find((s) => s.path === 'project.js').parts.join('')).toContain('files: globalThis.__files');
  });
  it('knows a block, and what data it starts with', () => {
    const made = makeRun(addPlace(base, 'block', { title: 'Litres' }), { place: 'block', language: 'en', ...tools });
    expect(made.slot).toMatchObject({ type: 'codeblock', title: 'Litres', language: 'water' });
    expect(typeof made.template).toBe('string');
  });
  it('knows the data that only lasts while it is open', () => {
    const made = run(addData(addData(base, 'draft', { kind: 'text', start: '', keep: 'open' }).project, 'glasses', { kind: 'number', start: 0, keep: 'always' }).project);
    expect(made.open).toEqual(['draft']);
  });
  it('says when there is nothing on its screen', () => {
    expect(run(base).empty).toBe(true);
    expect(run(withCode('1;')).empty).toBe(false);
    expect(run(addScreen(withCode('1;'), 'page').project).empty).toBe(false);
  });
});

it('the languages that it can be seen in', () => {
  expect(languagesOf(base)).toEqual(['en', 'ja', 'x-long']);
  expect(languageFor(base, 'ja')).toBe('ja');
  expect(languageFor(base, 'zh-Hans')).toBe('en');
});
it('the name of a place', () => {
  const project = addPlace(base, 'action', { title: 'Add' });
  expect([labelOf(project, 'action', 'en'), labelOf(project, 'action', 'ja'), labelOf(project, 'page', 'ja')]).toEqual(['Add', '追加', '水']);
});
it('has marks only when they are asked for, and only in what somebody wrote', () => {
  const one = withCode("import { when } from './kit.js';\nwhen.pressed('add', () => {});");
  const plain = run(one);
  expect(plain).toMatchObject({ count: null, sites: null });
  const made = run(one, { marks });
  expect(made.sites).toMatchObject([{ path: 'main.js', line: 2, kind: 'start', when: 'pressed', of: 'add' }]);
  expect(made.count).toBe(1);
  expect(made.key).not.toBe(plain.key);
  expect(made.scripts.filter((one) => one.path !== 'main.js')).toEqual(plain.scripts.filter((one) => one.path !== 'main.js'));
  expect(run(base, { marks })).toMatchObject({ count: 0, sites: [] });
  expect(run(base, { marks }).key).not.toBe(run(base).key);
});
