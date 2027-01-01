// @vitest-environment jsdom
// A project as files and back: what nobody changed is the same afterwards, and what an AI app changes is put in its place.
import { describe, expect, it } from 'vitest';
import { heightOf, topBlocks } from '../blocks/edit.js';
import { CATALOGUE, COMMON } from '../model/catalogue.js';
import { codeOf } from '../model/logic.js';
import { codeProblems, problemsOf } from '../model/problems.js';
import { allParts, newPart, newProject, putPart, setLogic, setProps } from '../model/project.js';
import { setWord } from '../model/words.js';
import { TEMPLATES } from '../templates/index.js';
import { asBlocks } from './blocks.js';
import { plainCode } from './code.js';
import { filesOf } from './files.js';
import { resultOf } from './result.js';
import { projectFrom } from './read.js';
import { shared } from './share.js';
import { ICONS, readAnswer } from './testing.js';

const LOADED = Object.fromEntries(await Promise.all(TEMPLATES.map(async ({ id, load }) => [id, await load()])));
const files = (changed, base, more) => projectFrom(changed, { icons: ICONS, base, ...more });
const problems = async (project) => [...problemsOf(project), ...(await codeProblems(project))].filter(({ level }) => level !== 'hint').map(({ text }) => text);
const codes = (project) => Object.fromEntries(['shared', ...Object.keys(project.screens)].map((name) => [name, plainCode(codeOf(project, name).code).trim()]));

describe('a project as files', () => {
  it('says what it is in few words', () => {
    const all = filesOf(readAnswer('water').project);
    expect(Object.keys(all)).toEqual(['module.json', 'main.json', 'main.js', 'settings.json', 'settings.js']);
    expect(all['module.json']).toBe(`{
  "name": "Water",
  "summary": "Count your glasses and see your week",
  "icon": "WaterDrop",
  "color": "#1a73e8",
  "language": "en",
  "places": { "page": ["main", "settings"] },
  "data": {
${all['module.json'].split('\n').slice(8, -2).join('\n')}
  }
}`);
    expect(all['main.js']).not.toContain('import');
    // (Nothing that goes without saying, and icons by their names.)
    expect(all['main.json']).not.toMatch(/"d":|"grow": false|"look": "filled"/);
    for (const [name, text] of Object.entries(all)) if (name.endsWith('.json')) expect(JSON.parse(text)).toBeTruthy();
  });
  it('comes back as the same project', async () => {
    for (const [id, project] of [...Object.entries(LOADED), ...['pays.sonnet', 'poll.sonnet', 'stats.haiku', 'packing.haiku'].map((name) => [name, readAnswer(name).project])]) {
      const all = filesOf(project);
      const { project: back, notes } = files(all, null, { languages: [project.language, ...project.languages] });
      expect([id, notes]).toEqual([id, []]);
      expect(codes(back)).toEqual(codes(project));
      expect(await problems(back)).toEqual(await problems(project));
      const alike = ({ name, summary, color, icon, language, languages, data, places, screens }) => ({ name, summary, color, icon: icon?.name ?? 'Extension', language, languages, data, screens, places: Object.fromEntries(Object.entries(places).map(([one, place]) => [one, place.screens])) });
      expect(alike(back)).toEqual(alike(project));
      // And when it is laid over itself, it is the very same: also when it is written in another way.
      expect(files(all, project).project).toBe(project);
      const other = Object.fromEntries(Object.entries(all).map(([name, text]) => [name, name.endsWith('.json') ? JSON.stringify(JSON.parse(text)) : text]));
      expect(files(other, project).project).toBe(project);
    }
  });
  it('has every kind of part, with whatever is set in it', () => {
    let p = newProject();
    for (const { type } of CATALOGUE) p = putPart(p, newPart(p, type), { screen: 'main' });
    for (const part of allParts(p.screens.main.parts)) {
      const given = CATALOGUE.find(({ type }) => type === part.type).props.concat(COMMON).map(({ key, kind, options }) => [key, { yesno: true, number: 4, choice: options?.at(-1).value, icon: { name: 'Star', d: 'M0 0z' }, options: ['a, b', 'c'], text: 'Some “words” {n}' }[kind] ?? 'things']);
      const full = setProps(p, part.name, Object.fromEntries(given));
      for (const one of [p, full]) expect(files({ 'main.json': filesOf(one)['main.json'] }, one).project).toBe(one);
      const [raw] = [filesOf(full)['main.json']];
      expect(files({ 'main.json': raw }, null).notes).toEqual([]);
    }
    // (In a file these stand beside what is set.)
    for (const { type, props } of CATALOGUE) expect([type, props.map(({ key }) => key).filter((key) => ['type', 'name', 'parts', 'children', 'props'].includes(key))]).toEqual([type, []]);
  });
});

describe('an answer that changes a project', () => {
  const { habit, notestats, reading } = LOADED;
  const all = filesOf(habit);
  const main = JSON.parse(all['main.json']);
  it('changes only what it is about', () => {
    const changed = { ...main, title: 'My habits', parts: [...main.parts, { type: 'text', name: 'end', text: 'That is all' }] };
    const { project } = files({ 'main.json': JSON.stringify(changed) }, habit);
    expect(project).not.toBe(habit);
    for (const key of Object.keys(habit)) if (key !== 'screens') expect(project[key]).toBe(habit[key]);
    expect(project.screens.main.parts.slice(0, -1)).toEqual(habit.screens.main.parts);
    project.screens.main.parts.slice(0, -1).forEach((part, i) => expect(part).toBe(habit.screens.main.parts[i]));
    expect(project.screens.main).toMatchObject({ title: 'My habits', parts: expect.arrayContaining([expect.objectContaining({ name: 'end' })]) });
  });
  it('keeps what no file shows', () => {
    const [{ name }] = allParts(habit.screens.main.parts);
    let p = setProps({ ...habit, version: '2.1.0', author: 'Ann', from: [{ kind: 'file', what: 'module', name: 'x' }], pictures: { 'a.png': 'data:image/png;base64,AAAA' } }, name, { later: 'from a newer maker' });
    p = { ...p, icon: { name: 'Star', d: 'M1 1z' }, data: { ...p.data, kept: { kind: 'text', start: '', keep: 'person', later: true } } };
    const sent = filesOf(p);
    expect(sent['module.json']).toContain('"pictures": ["a.png"]');
    const { project } = files({ 'module.json': sent['module.json'].replace('"summary": "', '"summary": "Now: '), 'main.json': sent['main.json'].replace('"title": "', '"title": "Now: ') }, p);
    for (const key of ['id', 'version', 'author', 'from', 'pictures', 'icon', 'data', 'logic']) expect([key, project[key]]).toEqual([key, p[key]]);
    expect(allParts(project.screens.main.parts)[0].props.later).toBe('from a newer maker');
    expect(project.summary).toMatch(/^Now: /);
  });
  it('can have new screens and delete some', () => {
    const more = { 'about.json': JSON.stringify({ title: 'About', parts: [{ type: main.parts[0].type, name: main.parts[0].name, text: 'x' }] }), 'about.js': `when.opens(() => part('${main.parts[0].name}').hide());` };
    const { project, notes } = files(more, habit);
    expect(Object.values(project.places)[0].screens.at(-1)).toBe('about');
    expect(notes).toEqual([]);
    // (What is there keeps its name.)
    expect(project.screens.main).toBe(habit.screens.main);
    expect(project.logic.about.text).toContain(`part('${main.parts[0].name}2')`);
    const gone = files({}, project, { gone: ['about.json', 'nothing.json'] }).project;
    expect(Object.keys(gone.screens)).toEqual(Object.keys(habit.screens));
    expect(files({}, LOADED.blank, { gone: ['main.json', 'main.js'] }).project.screens).toEqual(LOADED.blank.screens);
    const noFiles = files({}, notestats, { gone: ['stats.js'] }).project;
    expect(Object.keys(noFiles.files)).toEqual(Object.keys(notestats.files).filter((name) => name !== 'stats.js'));
  });
  it('doesn\'t lose data that it only forgot', () => {
    const { project } = files({ 'module.json': JSON.stringify({ name: habit.name, data: { extra: 'number' } }) }, habit);
    expect(project.data).toMatchObject({ extra: { kind: 'number' }, ...habit.data });
  });
  it('translates', () => {
    const p = setWord({ ...habit, languages: ['ja'], words: {} }, 'ja', 'x', 'y');
    const { project, notes } = files({ 'words.json': JSON.stringify({ ja: { 'Habit tracker': '習慣', 'Deleted ': '削除', 'Not there': 'x' }, 'zh-TW': { 'Habit tracker': '習慣' } }) }, p);
    expect([project.languages, project.words, notes]).toEqual([['ja', 'zh-Hant'], { ja: { x: 'y', 'Habit tracker': '習慣', Deleted: '削除' }, 'zh-Hant': { 'Habit tracker': '習慣' } }, []]);
  });
  it('keeps the translations that are there, unless others are wanted', () => {
    const words = { ja: { 'Habit tracker': '習慣の記録', '{count(habits)} habits': '習慣' } };
    const screen = { ...habit.screens.main, parts: [...habit.screens.main.parts, { type: 'text', name: 'many', props: { text: '{count(habits)} habits' } }] };
    const p = { ...habit, languages: ['ja'], words, screens: { ...habit.screens, main: screen } };
    const ja = { 'Habit tracker': '習慣', Delete: '消す', '{count(habits)} habits': '習慣は{count(habits)}個', Hello: 'こんにちは' };
    const came = { 'main.js': "when.opens(() => toast('Hello'));", 'words.json': JSON.stringify({ ja }) };
    // (Delete has one of its own, that of the maker. And one without what is in {…} was never right.)
    expect(files(came, p).project.words.ja).toEqual({ ...words.ja, '{count(habits)} habits': ja['{count(habits)} habits'], Hello: 'こんにちは' });
    for (const [given, wish] of [[came, 'Make the Japanese nicer'], [came, 'Better translations'], [{ 'words.json': came['words.json'] }, '']]) expect(files(given, p, { wish }).project.words.ja).toMatchObject({ 'Habit tracker': '習慣' });
    expect(files(came, p, { wish: 'Calmer, and add Chinese' }).project.words.ja).toMatchObject({ 'Habit tracker': '習慣の記録' });
  });
  it('gives blocks where blocks were, and keeps those that do the same', async () => {
    const stacks = (p) => topBlocks(p.logic.main.blocks);
    const code = all['main.js'];
    const [first] = stacks(reading).filter(({ type }) => type === 'when_pressed');
    expect(first).toBeTruthy();
    const sent = filesOf(reading)['main.js'];
    // (A new one, and one of the old ones with something more in it.)
    const head = codeOf(reading, 'main').code.split('\n').findIndex((line) => line.startsWith(`when.pressed('${first.fields.PART}'`));
    const line = codeOf(reading, 'main').code.split('\n')[head];
    const now = sent.replace(line, `${line.replace(/\{$/, "{\n  toast('Now');")}`) + "\n\nwhen.opens(() => {\n  toast('Hello');\n});";
    const before = stacks(reading);
    const { project, left } = await resultOf({ 'main.js': now }, { base: reading, icons: ICONS });
    expect(left).toEqual([]);
    const after = stacks(project);
    expect(after.length).toBe(before.length + 1);
    const same = before.filter((top) => after.some((one) => one.id === top.id));
    expect(same.length).toBe(before.length - 1);
    for (const top of same) expect({ ...after.find((one) => one.id === top.id), y: 0 }).toEqual({ ...top, y: 0 });
    const changed = after.find(({ type, fields }) => type === first.type && fields.PART === first.fields.PART);
    expect([changed.x, changed.y]).toEqual([first.x, first.y]);
    expect(codeOf(project, 'main').code).toContain("toast('Now')");
    // (Nothing stands on another.)
    const places = after.map(({ y }) => y).sort((a, b) => a - b);
    expect(new Set(places).size).toBe(places.length);
    // Written in another way it is still the same, so the blocks are, too.
    expect(asBlocks(files({ 'main.js': `// Again\n${code.replace(/;$/gm, ' ;')}` }, habit).project, habit).project).toBe(habit);
  });
  it('makes room for blocks that grow, and puts new ones where nothing is', () => {
    const more = Array.from({ length: 6 }, (_, i) => `  toast('${i}');\n`).join('');
    const grown = all['main.js'].replace(/^((?:when\.|function ).*\{)$/gm, `$1\n${more.trimEnd()}`);
    const { project } = asBlocks(files({ 'main.js': `${grown}\n\nwhen.opens(() => {\n${more}});\n\nfunction other() {\n${more}}` }, habit).project, habit);
    const [before, after] = [habit, project].map((p) => topBlocks(p.logic.main.blocks).toSorted((a, b) => a.y - b.y));
    expect(after.length).toBe(before.length + 2);
    expect(after.filter((top, i) => before[i] && heightOf(top) > heightOf(before[i]) + 200).length).toBeGreaterThan(3);
    for (const [i, top] of after.slice(1).entries()) expect(top.y, top.type).toBeGreaterThan(after[i].y + heightOf(after[i]));
  });
  it('leaves code as code', () => {
    const p = setLogic(habit, 'main', { use: 'code', text: codeOf(habit, 'main').code });
    const { project } = asBlocks(files({ 'main.js': `${all['main.js']}\n\nwhen.opens(() => toast('x'));` }, p).project, p);
    expect(project.logic.main.use).toBe('code');
  });
});

describe('what didn\'t change', () => {
  it('is the same object', () => {
    const was = { a: [{ b: 1 }, { c: [2, 3] }], d: null, e: 'x' };
    expect(shared(structuredClone(was), was)).toBe(was);
    const now = shared({ ...structuredClone(was), e: 'y' }, was);
    expect([now.a === was.a, now.e]).toEqual([true, 'y']);
    const other = shared({ a: [{ b: 1 }, { c: [2, 4] }] }, was);
    expect([other.a[0] === was.a[0], other]).toEqual([true, { a: [{ b: 1 }, { c: [2, 4] }] }]);
    expect(shared([], {})).toEqual([]);
    expect(shared({ a: undefined }, {})).toEqual({ a: undefined });
  });
});
