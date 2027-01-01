// Code and the blocks made of it do the same: both are run, and have to leave the same behind. What only looks the same would come out here.
import { expect, it } from 'vitest';
import { project, run } from '../testing.js';
import { blocksFrom } from './index.js';

const KIT = "import { ask, clamp, confirm, count, data, find, given, number, reset, tell, toast, trim, when, where } from './kit.js';\n";
const at = { project: project(), name: 'main' };
/** What is left after “add” was pressed: the data, and all that it asked of what is around it. */
async function left(code, { press = () => {}, ...world } = {}) {
  const it = await run(code, world);
  await Promise.all([it.press('add'), press(it)]);
  // (A function that nobody waits for may still be at it.)
  await new Promise((done) => setTimeout(done, 30));
  return JSON.stringify([it.did, { ...it.data, books: it.data.books.map(({ id, ...book }) => [id.length > 1 || id, book]) }]); // (new ids are others each time)
}
/** What of this stays code, once both did the same. */
async function asCode(code, ...worlds) {
  const { back, blocks, left: stays } = blocksFrom(KIT + code, at);
  expect(blocks).not.toBe(null);
  for (const world of [{}, ...worlds]) expect(await left(back, world), back).toBe(await left(KIT + code, world));
  return stays.map(({ text }) => text);
}
const pressed = (lines) => `when.pressed('add', () => {\n${lines}\n});`;

it('with a value that is missing', async () => {
  // (Nothing was given: a new one, and not the first one that there is.)
  const save = "const book = data.books.find((one) => one.id === given()?.id);\nif (book) book.title = data.draft;\nelse data.books.push({ title: data.draft });";
  expect(await asCode(pressed(save), { given: { id: 'b' } }, { given: { id: 'gone' } })).toEqual([]);
  expect(await asCode(pressed('data.books = data.books.filter((one) => one.id === given()?.id);'), { given: { id: 'b' } })).toEqual([]);
  expect(await asCode(pressed("if (data.books.some((one) => one.title === data.tags[5])) toast('Yes');\ndata.glasses = data.books.filter((one) => one.title === given()?.title).length;"), { given: { title: 'Kitchen' } })).toEqual([]);
});
it('with an answer that nobody gave', async () => {
  const code = "when.pressed('add', async () => {\n  data.books.push({ title: '' });\n  const title = await ask('Which?');\n  const book = data.books.find((one) => one.title === title);\n  if (book) toast('There it is');\n});";
  expect(await asCode(code, { answers: { ask: null } }, { answers: { ask: 'Kitchen' } })).toEqual(["await ask('Which?')"]);
});
it('with a text that is no number', async () => {
  const save = (test, more = '') => pressed(`data.draft = trim(data.draft);\nconst age = Number(data.draft);${more}\nif (${test}) {\n  data.goal = 1;\n  toast('Saved');\n} else toast('Write a number');`);
  const filled = ['', '12', '-3', '0'].map((text) => ({ press: (it) => (it.data.draft = text, it.press('add')) }));
  for (const test of ['age >= 0', '!(age < 5)', 'age === age', '0 <= age', 'age !== 0', 'Number(data.draft) * 2 > -1']) expect([test, await asCode(save(test), ...filled)]).toEqual([test, ['Number(data.draft)']]);
  for (const test of ['half <= 9', '!isNaN(half)', 'Number.isFinite(half)']) expect((await asCode(save('age > 0', `\nconst half = (age + 1) / 2;\nif (${test}) data.goal = 1;`), ...filled)).slice(0, 2)).toEqual(['Number(data.draft)', 'age']);
  expect(await asCode(save('age * 2 > -1'), ...filled)).toEqual(['Number(data.draft)', 'age']);
  // (Here both of them say no.)
  for (const test of ['age > 0', 'age', 'age === 12', '(Number(data.draft) || 0) >= 0']) expect([test, await asCode(save(test), ...filled)]).toEqual([test, []]);
  expect(await asCode(pressed("let n = 1;\nn = +data.draft;\nif (n <= 0 || n !== n) toast('No');"), ...filled)).toEqual(['+data.draft']);
});
it('while a function goes on that nobody waits for', async () => {
  const loop = "\nasync function loop() {\n  while (data.loud) {\n    await new Promise((done) => setTimeout(done, 2));\n    data.glasses -= 1;\n    if (data.glasses < 0) data.loud = false;\n  }\n}";
  expect(await asCode(`${pressed("data.loud = true;\nloop();\ntoast('Started');")}${loop}`)).toEqual(['loop();']);
  // (A button takes no second press until all is done: this one is to stop it again.)
  expect(await asCode(`${pressed('data.loud = !data.loud;\nif (data.loud) start();')}${loop}\nfunction start() { loop(); }`)).toEqual(['loop();']);
  expect(await asCode(`when.pressed('add', async () => {\n  data.loud = true;\n  await loop();\n  toast('Done');\n});${loop}`)).toEqual([]);

  const save = "\nasync function save() {\n  if (await confirm('Save it?', { ok: 'Save' })) data.goal = 1;\n}";
  expect(await asCode(`${pressed('save();\nback();').replace('back()', "reset('draft')")}${save}`, { answers: { confirm: true } })).toEqual(['save();']);
  expect(await asCode(pressed("tell('Done', 'It is saved');\ndata.goal = 1;"))).toEqual(["tell('Done', 'It is saved');"]);
  // (Nothing comes after it, or the one who runs it waits for what it gives back.)
  for (const code of [pressed('data.glasses = 0;\nsave();'), pressed('if (data.glasses > 1) save();'), pressed('return save();'), "when.pressed('add', () => save());"]) expect(await asCode(`${code}${save}`, { answers: { confirm: true } })).toEqual([]);
  expect(await asCode(`when.pressed('add', () => loop());${loop}`)).toEqual([]);
});
