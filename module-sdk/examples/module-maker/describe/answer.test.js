import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { storage } from '../state/testing.js';
import { answerOf } from './answer.js';
import { changeRequest, newRequest } from './requests.js';
import { stateOf } from './stateOf.js';

vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage }));

const water = readFileSync(join(import.meta.dirname, 'answers/water.txt'), 'utf8');
const NEW = { languages: ['en'], places: ['page'] };
const read = (text, { had = null, more = false, sent = null, ...options } = {}) => answerOf({ text, had, more, sent }, { ...NEW, ...options });

it('knows when there is no module in it', async () => {
  expect(await read('Sure! What colour would you like?')).toEqual({ why: 'nothing' });
  expect(await read(newRequest({ ...NEW, wish: 'Water' }).text)).toEqual({ why: 'asked' });
});
it('has all that there is to show of a good one', async () => {
  const { all, project, told, changes, rest, wrong, things, asCode } = await read(water);
  expect(Object.keys(all.files)).toContain('main.js');
  expect(project.screens.main.parts.length).toBeGreaterThan(0);
  expect({ told, changes, rest, wrong, asCode }).toEqual({ told: [], changes: [], rest: '', wrong: '', asCode: 0 });
  expect(things).toBeGreaterThan(0);
});
it('goes on with the next answer when one was cut off', async () => {
  const at = water.lastIndexOf('===', water.indexOf('=== end ===') - 1);
  const first = await read(water.slice(0, at + 40));
  expect(first.rest).toMatch(/^Your answer was cut off in \w+\.js/);
  const whole = await read(`\`\`\`\n${water.slice(water.lastIndexOf('\n', at) + 1)}`, { had: first.all, more: true });
  expect(whole.rest).toBe('');
  expect(whole.project.screens).toEqual((await read(water)).project.screens);
});
it('says what is not right for people, the worst first, and where', async () => {
  const text = water.replace('"parts": [', '"parts": [\n    { "type": "compass", "name": "g" },\n    { "type": "text", "name": "odd", "text": "{litres + 1}" },');
  const { told, wrong } = await read(text);
  expect(told.length).toBeGreaterThan(1);
  const order = ['error', 'warning', 'hint'];
  expect(told.map(({ level }) => order.indexOf(level))).toEqual(told.map(({ level }) => order.indexOf(level)).toSorted());
  expect(told.find((one) => one.text.includes('compass')).where).toMatch(/Layout$/);
  expect(wrong).toContain('compass');
});
it('only says that it works when nothing is left to look at', async () => {
  const say = async (text, isChange, more) => stateOf({ answer: await read(text, more) }, isChange);
  expect(await say(water)).toEqual({ kind: 'good', text: 'It works' });
  // (What is only called differently now is no reason to look.)
  expect(await say(water.replace('"WaterDrop"', '"Xyzzy"'))).toEqual({ kind: 'good', text: 'It works' });
  const odd = water.replace('"parts": [', '"parts": [\n    { "type": "compass", "name": "g" },');
  expect(await say(odd)).toEqual({ kind: 'warning', text: '1 thing to look at' });
  expect(await say(odd.replace('"parts": [', '"parts": [\n    { "type": "map", "name": "h" },'))).toEqual({ kind: 'warning', text: '2 things to look at' });
  expect(await say(water.replace('data.cheered = true;', 'data.cheered = ;'))).toMatchObject({ kind: 'error' });
  expect(await say(water.slice(0, 900))).toMatchObject({ kind: 'warning', text: 'The answer was cut off' });
  const { project } = await read(water);
  expect(await say('```\n=== main.js ===\n\n=== end ===\n```', true, { base: { ...project, logic: {} } })).toMatchObject({ kind: 'same' });
});
it('tells what a change does, and what was changed by hand since it was asked for', async () => {
  const { project } = await read(water);
  const { text, sent, isLong } = changeRequest(project, { wish: 'Ten glasses' });
  expect(text).toContain('Ten glasses');
  expect(isLong).toBe(false);
  expect(Object.keys(sent)).toContain('main.json');

  const same = await read(text.slice(text.indexOf('=== module.json')).split('\n```')[0], { base: project, sent });
  expect(same.changes).toEqual([]);
  const touched = { ...project, screens: { ...project.screens, main: { ...project.screens.main, title: 'Mine' } } };
  const answer = '```\n=== main.json ===\n{ "title": "Theirs", "parts": [] }\n=== end ===\n```';
  expect((await read(answer, { base: project, sent })).changes).toMatchObject([{ file: 'main.json', what: 'changed' }]);
  expect((await read(answer, { base: project, sent })).changes[0].byHand).toBeUndefined();
  expect((await read(answer, { base: touched, sent })).changes).toMatchObject([{ file: 'main.json', byHand: true }]);
});
it('leaves out what was not right before, unless that was to be put right', async () => {
  const { project } = await read('```\n=== module.json ===\n{ "name": "A" }\n=== main.json ===\n{ "title": "A", "parts": [{ "type": "button", "name": "send", "text": "Send" }] }\n=== end ===\n```');
  const { problemsOf } = await import('../model/problems.js');
  const known = problemsOf(project);
  expect(known.length).toBeGreaterThan(0);
  const answer = '```\n=== module.json ===\n{ "name": "B" }\n=== end ===\n```';
  expect((await read(answer, { base: project, known })).wrong).toBe('');
  expect((await read(answer, { base: project })).wrong).toContain('"send"');
  expect(changeRequest(project, { wish: '', problems: known }).text).toMatch(/Put right what does not work\.[\s\S]*wrong in it now[\s\S]*"send"/);
});
it('says a thing once, with all the places where it is so', async () => {
  const { told } = await read(readFileSync(join(import.meta.dirname, 'answers/cards.sonnet.txt'), 'utf8'));
  expect(told.filter(({ text }) => text.includes('“back”'))).toEqual([{ level: 'hint', text: '“back” can\'t be a name. It is “backText” now.', where: 'Details · Data' }]);
  const twice = await read(water.replaceAll('"parts": [', '"parts": [\n    { "type": "compass" },'));
  expect(twice.told.filter(({ text }) => text.includes('compass'))).toMatchObject([{ where: expect.stringMatching(/Layout, .*Layout$/) }]);
  expect((await read(water.replace(/"icon": "\w+"/, '"icon": "Nonsense"'))).told[0].where).toBe('Details');
});
