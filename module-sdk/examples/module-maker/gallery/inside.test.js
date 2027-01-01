import { describe, expect, it } from 'vitest';
import { b, savedAs, txt, under } from '../blocks/testing.js';
import { withFrom } from '../model/from.js';
import { newProject, putPart, setFile, setLogic, setPicture, tidy } from '../model/project.js';
import { TEMPLATES } from '../templates/index.js';
import { forOthers, insideOf, isPrivate } from './inside.js';

globalThis.document ??= { documentElement: {} }; // (the language of the page is set there)
const withText = (text, project = newProject({ name: 'Water' })) => putPart(project, { type: 'text', name: 'hello', props: { text } }, { screen: 'main' });
const inCode = (text) => setLogic(newProject({ name: 'Water' }), 'main', { use: 'code', text });
const keys = (project) => insideOf(project).keys.map(({ text }) => text);

describe('what may be private', () => {
  it('is nothing in a module that is only a module', () => {
    const plain = withText('{count} glasses', newProject({ name: 'Water', data: { count: { kind: 'number', start: 8 }, done: { kind: 'yesno' }, day: { kind: 'date', start: '2027-01-01' } } }));
    expect(isPrivate(insideOf(plain))).toBe(false);
    expect(isPrivate(insideOf(tidy(plain)))).toBe(false);
  });
  it('finds keys and passwords in code, and says where', () => {
    expect(insideOf(inCode("const token = 'hunter2hunter2';")).keys).toEqual([{ text: 'hunter2hunter2', where: 'Main screen' }]);
    for (const [code, key] of [
      ["fetch('https://a.net/x?city=Kyoto&api_key=abc123def')", 'abc123def'],
      [`headers: { Authorization: '${'Bearer'} abcdefghijklmnop' }`, 'abcdefghijklmnop'], // (written in two pieces: made up, but scanners take it for a real one)
      ["let a = 'ghp_abcdefghijklmnopqrstuvwxyz0123456789'", 'ghp_abcdefghijklmnopqrstuvwxyz0123456789'],
      ["let a = 'aB3dE5fG7hJ9kL1mN3pQ5rS7'", 'aB3dE5fG7hJ9kL1mN3pQ5rS7'],
      ["let a = '0123456789abcdef0123456789abcdef'", '0123456789abcdef0123456789abcdef'],
      ["let a = 'https://mei:secret1@home.net'", 'secret1'],
      ['password: "correct-horse"', 'correct-horse'],
    ]) expect(keys(inCode(code)), code).toContain(key);
  });
  it('takes no ordinary code for one', () => {
    for (const code of ["part('token').set({ text: '' })", 'const key = item.key;', "if (password === '') return;", "when.pressed('showTheSecondPageOfTheList2026and27', go);", "import { aVeryLongNameOfAFunctionThatCounts } from './kit.js';", "const url = `https://a.net/?key=${data.key}`;", "const path = 'M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5a2.5';"]) expect(keys(inCode(code)), code).toEqual([]);
  });
  it('looks into blocks, files, data and texts', () => {
    const key = 'sk-abcdefghijklmnop1234';
    expect(keys(setLogic(newProject(), 'main', { use: 'blocks', blocks: savedAs(under(b('when_opens'), b('say', { TEXT: txt(`my key is ${key}`) }))) }))).toEqual([key]);
    expect(insideOf(setFile(newProject(), 'week.js', `const a = '${key}';`)).keys).toEqual([{ text: key, where: 'week.js' }]);
    expect(insideOf(newProject({ data: { mine: { kind: 'text', start: key } } })).keys).toEqual([{ text: key, where: 'mine' }]);
  });
  it('finds addresses, websites and pictures', () => {
    const picture = 'data:image/png;base64,AAAA';
    const all = insideOf({ ...setPicture(withText('Write to mei@home.net, not to you@example.com'), 'cat.png', picture), network: ['https://api.home.net'] });
    expect(all).toMatchObject({ mails: [{ text: 'mei@home.net', where: 'Main screen' }], sites: ['https://api.home.net'], pictures: [{ name: 'cat.png', url: picture }], keys: [], starts: [] });
  });
  it('finds addresses in translations, in titles, in what a new block starts with and in websites', () => {
    const project = withText('Write to me', newProject({ name: 'Water', places: { page: { screens: ['main'], title: 'For a@home.net' }, block: { screens: ['inNote'], template: 'from: b@home.net' } }, words: { ja: { 'Write to me': 'c@home.net まで', Gone: 'd@home.net' } }, network: ['https://e@home.net'] }));
    expect(insideOf(project).mails).toEqual([['a', 'Page'], ['b', 'Block in a note'], ['c', 'Japanese'], ['e', 'Websites']].map(([one, where]) => ({ text: `${one}@home.net`, where })));
  });
  it('says what data starts with, where somebody wrote something', () => {
    const project = newProject({
      data: {
        books: { kind: 'records', start: ['Dune', 'Emma', 'Ulysses', 'Ada'].map((title) => ({ title })), fields: { title: { kind: 'text' } } },
        phone: { kind: 'list', start: [5551234] }, pot: { kind: 'text', start: 'Food' }, mark: { kind: 'text', start: '?' },
      },
    });
    const picked = putPart(project, { type: 'choice', name: 'which', props: { options: ['Food', 'Home'], data: 'pot' } }, { screen: 'main' });
    expect(insideOf(picked).starts).toEqual([{ name: 'books', words: ['Dune', 'Emma', 'Ulysses'], more: 1 }, { name: 'phone', words: ['5551234'], more: 0 }]);
  });
  it('says so of lists of numbers and days, too', () => {
    const fields = { day: { kind: 'date' }, kg: { kind: 'number' }, done: { kind: 'yesno' } };
    const project = newProject({
      data: {
        weights: { kind: 'records', start: [{ id: 'a', day: '2027-01-01', kg: 71.5 }], fields }, pulse: { kind: 'list', start: [61, 64] }, sizes: { kind: 'records', start: [{ kg: 3 }], fields },
        none: { kind: 'list', start: [0, 0, ''] }, blank: { kind: 'records', start: [{ id: 'b', day: '', done: false }], fields }, dice: { kind: 'list', start: [5, 6], keep: 'open' },
      },
    });
    expect(insideOf(project).starts).toEqual([['weights', '2027-01-01'], ['pulse', '61', '64'], ['sizes', '3']].map(([name, ...words]) => ({ name, words, more: 0 })));
    const { data } = forOthers(project, { start: false });
    expect([data.weights.start, data.pulse.start, data.dice.start]).toEqual([[], [], [5, 6]]);
  });
  it('is quick, also with very long texts', () => {
    const before = performance.now();
    for (const text of ['a'.repeat(200_000), 'aB3-'.repeat(50_000), '?key='.repeat(40_000), 'token'.repeat(40_000), 'a@'.repeat(100_000), 'https://'.repeat(25_000)]) insideOf(inCode(text));
    expect(performance.now() - before).toBeLessThan(3000);
  });
});

describe('what others get', () => {
  it('has nothing of what it is called here and what for, nor of what is written on its blocks', () => {
    const named = { name: 'Toms diary', id: 'toms-diary', summary: 'For Tom', places: { page: { title: 'Toms diary', screens: ['main'] }, block: { title: 'Days', language: 'toms-diary', screens: ['inNote'] } }, words: { ja: { 'Toms diary': 'Tomの日記', 'For Tom': 'Tomのため', Hello: 'こんにちは' } } };
    const note = { icons: { comment: { text: 'Tom must not see this' } } };
    const blocks = { ...savedAs(under({ ...b('when_opens'), ...note }, { ...b('say', { TEXT: { ...txt('Hi'), ...note } }), ...note })), workspaceComments: [{ text: 'ask Tom' }] };
    const made = forOthers(setLogic(setLogic(withText('Hello', newProject(named)), 'main', { blocks }), 'shared', { blocks }));
    expect(JSON.stringify(made)).not.toMatch(/tom/i);
    expect([made.words.ja, made.places.block.title, made.logic.main.blocks.blocks.blocks[0].next.block.type]).toEqual([{ Hello: 'こんにちは' }, 'Days', 'say']);
  });
  it('has its pictures without where they were taken', () => {
    const as = (...text) => `data:image/png;base64,${btoa(text.join(''))}`;
    const piece = (name, text) => `\0\0\0${String.fromCharCode(text.length)}${name}${text}sum!`;
    const [start, end] = ['\x89PNG\r\n\x1a\n', piece('IEND', '')];
    expect(forOthers(setPicture(newProject(), 'cat.png', as(start, piece('eXIf', '35N 135E'), piece('IDAT', 'cat'), end))).pictures).toEqual({ 'cat.png': as(start, piece('IDAT', 'cat'), end) });
  });
  it('has no name of whoever made it, and none of a file that it came in', () => {
    const made = forOthers(withFrom(newProject({ name: 'Water', author: 'Mei Lee' }), [{ kind: 'file', what: 'module', name: 'For Anna' }, { kind: 'gallery', what: 'module', name: 'Glasses', by: 'Sam' }]));
    expect(made.author).toBe('');
    expect(made.from.map(({ name }) => name)).toEqual(['Glasses']);
    expect(forOthers(withFrom(newProject(), { kind: 'file', what: 'module', name: 'For Anna' }))).not.toHaveProperty('from');
  });
  it('has nothing that is left over: code under the blocks, and words of texts that are gone', () => {
    const project = withText('Hello', newProject({ words: { ja: { Hello: 'こんにちは', 'Call Anna': 'アンナに電話' } } }));
    const both = setLogic(setLogic(project, 'main', { use: 'code', text: 'let a;', blocks: savedAs(b('when_opens')) }), 'shared', { use: 'blocks', text: '// old', blocks: savedAs(b('when_opens')) });
    const { logic, words } = forOthers(both);
    expect([logic.main.blocks, logic.shared.text, words.ja]).toEqual([null, '', { Hello: 'こんにちは' }]);
  });
  it('leaves out what the data starts with, if that is wanted', () => {
    const data = { names: { kind: 'list', start: ['Mei'] }, goal: { kind: 'number', start: 8 } };
    expect(forOthers(newProject({ data })).data.names.start).toEqual(['Mei']);
    const { data: now } = forOthers(newProject({ data }), { start: false });
    expect([now.names.start, now.goal.start]).toEqual([[], 8]);
  });
  it('is a project like any other', async () => {
    for (const template of TEMPLATES) {
      const project = await template.load();
      const made = forOthers(project, { start: false });
      expect(tidy(structuredClone(made)), template.name).toEqual({ ...made, id: 'my-module', name: 'My module', summary: '' });
      expect(insideOf(project).keys, template.name).toEqual([]);
    }
  });
});
