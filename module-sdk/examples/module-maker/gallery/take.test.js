// @vitest-environment jsdom
// What becomes of something shared once somebody takes it.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server, storage } from '../state/testing.js';
import { error, fill, gallery, made } from './testing.js';

vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage, gallery }));
const kit = { show: vi.fn(), openPage: vi.fn(), snack: vi.fn() };
vi.mock('notes-kit/react', async (original) => ({ ...(await original()), show: (...all) => kit.show(...all), openPage: (...all) => kit.openPage(...all), snack: (...all) => kit.snack(...all) }));
vi.stubGlobal('CompressionStream', undefined); // (jsdom has nothing to read what is packed)
const { speak } = await import('notes-kit');
const { takePart } = await import('../model/own.js');
const { newProject, putPart, setLogic } = await import('../model/project.js');
const { addToYours, copyOf, startWith } = await import('./take.js');
const { parts, partBody } = await import('../state/parts.js');

const project = putPart(newProject({ name: 'Water', author: 'Mei', version: '3.1.0', words: { ja: { Water: '水', 'Add one': '1つ追加' } } }), { type: 'button', name: 'add', props: { text: 'Add one' } }, { screen: 'main' });
const item = { id: 'shared-1', kind: 'module', title: 'Water', title_localized: { ja: '水' }, languages: ['en', 'ja'], author: 'Mei', card: { icon: 'M1 1h1' }, mine: false };
const part = { ...item, kind: 'part', title: 'Button', title_localized: {} };
const own = takePart(project, 'add').own;

beforeEach(async () => {
  Object.assign(server, { kept: new Map(), fails: null, calls: [], count: 0 });
  fill([{ kind: 'module', title: 'Water', content: {}, takes: 1 }]);
  Object.values(kit).forEach((fn) => fn.mockReset());
  await parts.load();
  parts.set({});
});

describe('a copy', () => {
  it('begins anew, and says whose it was', () => {
    expect(copyOf(item, project)).toMatchObject({ name: 'Water', version: '1.0.0', author: '', from: [{ kind: 'gallery', what: 'module', name: 'Water', by: 'Mei' }] });
    expect(copyOf({ ...item, mine: true }, project)).not.toHaveProperty('from');
    expect(copyOf(item, setLogic(project, 'main', { use: 'code', text: 'let x = 1;' })).from[0].code).toBe(true);
  });
  it('remembers where that was from, too', () => {
    const before = { kind: 'gallery', what: 'module', name: 'Glasses', by: 'Sam' };
    expect(copyOf(item, { ...project, from: [before] }).from.map(({ name }) => name)).toEqual(['Glasses', 'Water']);
  });
  it('is in the language of the person, when it has that', async () => {
    await speak('ja', { ja: {} });
    const copy = copyOf(item, project);
    await speak('en');
    expect(copy).toMatchObject({ language: 'ja', name: '水' });
    expect(copy.screens.main.parts[0].props.text).toBe('1つ追加');
  });
  it('is called as it is in the gallery', () => expect(copyOf({ ...item, title: 'Water for all', title_localized: {} }, project).name).toBe('Water for all'));
});

it('a module is asked about, then it is there, and back from it is the first page', async () => {
  kit.show.mockResolvedValue('abc');
  await startWith(item, project);
  expect(kit.show.mock.calls[0][1]).toMatchObject({ from: 'Water', project: { version: '1.0.0' }, isCopy: true });
  expect(kit.openPage).toHaveBeenCalledWith('project', { id: 'abc' }, { alone: true });
  await vi.waitFor(() => expect(made.all[0].takes).toBe(2));
});
it('nothing is counted for who thinks better of it, and nobody hears when it can not be', async () => {
  kit.show.mockResolvedValue(undefined);
  await startWith(item, project);
  expect([kit.openPage.mock.calls, made.calls]).toEqual([[], []]);
  kit.show.mockResolvedValue('abc');
  made.fails = error('network');
  await startWith(item, project);
  await new Promise((done) => setTimeout(done, 20));
  expect(kit.snack).not.toHaveBeenCalled();
});
it('a part is under those of one’s own, beside one with the same name', async () => {
  expect([await addToYours(part, own), await addToYours(part, own)]).toEqual([true, true]);
  expect(Object.values(parts.value).map(({ name, icon, type, from }) => [name, icon, type, from])).toEqual([['Button', 'M1 1h1', 'button', ''], ['Button 2', 'M1 1h1', 'button', '']]);
  expect((await partBody(Object.keys(parts.value)[1])).from).toEqual([{ kind: 'gallery', what: 'part', name: 'Button', by: 'Mei' }]);
  expect(kit.snack).toHaveBeenLastCalledWith('“Button 2” is under “Yours” in the list of parts.');
});
it('says when a part could not be kept', async () => {
  server.fails = error('network');
  expect(await addToYours(part, own)).toBe(false);
  expect(Object.keys(parts.value)).toEqual([]);
  expect(kit.snack).toHaveBeenCalledTimes(1);
  expect(made.calls).toEqual([]);
});
