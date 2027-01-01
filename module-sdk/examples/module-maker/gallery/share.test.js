// @vitest-environment jsdom
// What the app is given to share, and what is kept of it here.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server, storage } from '../state/testing.js';
import { error, fill, gallery, made } from './testing.js';

vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage, gallery }));
const kit = { show: vi.fn(), snack: vi.fn(), confirm: vi.fn() };
vi.mock('notes-kit/react', async (original) => ({ ...(await original()), show: (...all) => kit.show(...all), snack: (...all) => kit.snack(...all), confirm: (...all) => kit.confirm(...all) }));
vi.stubGlobal('CompressionStream', undefined); // (jsdom has nothing to read what is packed)
const { takePart } = await import('../model/own.js');
const { newProject, putPart } = await import('../model/project.js');
const { addProject, index, writeProject } = await import('../state/store.js');
const { parts, savePart } = await import('../state/parts.js');
const { openShared } = await import('./opened.js');
const { itemOf, stop } = await import('./share.js');
const { shareModule } = await import('./sharing.js');
const { sharePart } = await import('./sharePart.js');

const water = putPart(newProject({ name: 'Water', summary: 'Counts', author: 'Mei', color: '#1a73e8', icon: { name: 'Drop', d: 'M1 1h1' }, words: { ja: { Water: '水', Counts: '数えます' } } }), { type: 'button', name: 'add', props: { text: 'Add one' } }, { screen: 'main' });
const names = (project) => ({ ...project, data: { names: { kind: 'list', start: ['Anna'] } } });
const shared = () => made.calls.filter(([method]) => method === 'share').map(([, item]) => item);
const card = (key) => index.value[key];

beforeEach(async () => {
  Object.assign(server, { kept: new Map(), fails: null, calls: [], count: 0 });
  fill([]);
  Object.values(kit).forEach((fn) => fn.mockReset());
  await Promise.all([index.load(), parts.load()]);
  index.set({});
  parts.set({});
});

describe('what the app is given', () => {
  it('of a module: its name and what it does, in all its languages, and a card', async () => {
    expect(await itemOf({ kind: 'module', key: 'abc' }, water)).toMatchObject({
      key: 'module-abc', kind: 'module', title: 'Water', title_localized: { ja: '水' }, description: 'Counts', description_localized: { ja: '数えます' }, languages: ['en', 'ja'],
      card: { icon: 'M1 1h1', color: '#1a73e8', tags: ['page'] },
    });
  });
  it('what it is called and does is not in what goes along: the person may still write something else for that', async () => {
    const { content } = await itemOf({ kind: 'module', key: 'abc' }, { ...water, id: 'water', places: { page: { ...water.places.page, title: 'Water' } }, screens: { main: { ...water.screens.main, title: 'Water' } } });
    for (const word of ['Water', 'water', 'Counts', '水', '数えます', 'Mei']) expect(content.json).not.toContain(word);
    expect((await openShared({ kind: 'module', title: 'Drinks', description: '', content })).project).toMatchObject({ name: 'Drinks', summary: '' });
  });
  it('of a part: what it is called here, and nothing of the module it is from', async () => {
    const item = await itemOf({ kind: 'part', key: 'abc', name: 'Big button', icon: '' }, takePart(water, 'add').own);
    expect(item).toMatchObject({ key: 'part-abc', kind: 'part', title: 'Big button', title_localized: {}, description: '', languages: ['en'], card: { icon: expect.stringMatching(/^M/), color: null, tags: ['button'] } });
    expect(item.content.json).not.toContain('Water');
    expect(item.content.json).not.toContain('water');
  });
});

describe('sharing', () => {
  it('asks at once when there is nothing to look through, and remembers that it is shared', async () => {
    const key = await addProject(water);
    expect(await shareModule(key)).toBe(true);
    expect(kit.show).not.toHaveBeenCalled();
    expect(card(key).shared).toEqual({ id: made.all[0].id, at: expect.any(Number), said: ['Water', 'Counts'] });
    await writeProject(key, water);
    expect(card(key).shared.id).toBe(made.all[0].id); // (a change of the module keeps that)
  });
  it('shows what may be private first, and how it stands with what is shared already', async () => {
    const [plain, other] = [await addProject(water), await addProject(names(water))];
    await shareModule(other);
    await shareModule(plain);
    await shareModule(plain);
    expect(kit.show.mock.calls.map(([, { what, inside }]) => [!!what.shared, inside.starts.length])).toEqual([[false, 1], [true, 0]]);
    expect(shared()).toHaveLength(1);
  });
  it('is there once, also when the answer got lost', async () => {
    const key = await addProject(water);
    await shareModule(key);
    index.set((all) => ({ ...all, [key]: { ...all[key], shared: undefined } }));
    await shareModule(key);
    await shareModule(await addProject(water));
    expect(made.all.map(({ revision }) => revision)).toEqual([2, 1]);
  });
  it('takes what is open as it is now', async () => {
    const key = await addProject(water);
    const flush = vi.fn(async () => {});
    await shareModule(key, { project: water, flush, editor: { project: { ...water, name: 'Glasses' } } });
    expect([flush.mock.calls.length, shared()[0].title]).toEqual([1, 'Glasses']);
  });
  it('keeps nothing when the person thinks better of it', async () => {
    made.shares = () => null;
    const key = await addProject(water);
    expect(await shareModule(key)).toBe(false);
    expect(card(key).shared).toBeUndefined();
  });
  it('has another button when the press was too long ago', async () => {
    made.fails = (method) => method === 'share' && error('no_click');
    await shareModule(await addProject(water));
    expect([kit.show.mock.calls.length, kit.snack.mock.calls.length]).toEqual([1, 0]);
  });
  it('says when it could not be read, or when there is no gallery', async () => {
    const key = await addProject(water);
    server.fails = error('network');
    await shareModule(key);
    server.fails = null;
    made.fails = error('unknown_method');
    await shareModule(key);
    expect(kit.snack.mock.calls.map(([text]) => text)).toEqual(["Couldn't load this. Try again.", 'This needs a newer version of the app. Reload it first.']);
  });
  it('works the same for a part', async () => {
    await savePart(takePart(water, 'add').own, { name: 'Big button', icon: '', from: 'x', part: 'add' });
    const [key] = Object.keys(parts.value);
    expect(await sharePart(key)).toBe(true);
    expect([shared()[0].title, parts.value[key].shared.id]).toEqual(['Big button', made.all[0].id]);
  });
});

describe('sharing again', () => {
  const given = async (before, project) => {
    const { give } = await import('./share.js');
    made.calls = [];
    const note = vi.fn();
    await give({ note, shared: { id: 'a', at: 1, said: ['Water', 'Counts'] } }, await itemOf({ kind: 'module', key: 'abc' }, project), before);
    return shared()[0];
  };
  it('keeps what was written in the window of the app, until it is called another thing here', async () => {
    fill([{ id: 'a', kind: 'module', title: 'Water for all', description: 'Counts glasses', content: {}, mine: true }]);
    expect(await given(made.all[0], water)).toMatchObject({ id: 'a', title: 'Water for all', description: 'Counts glasses' });
    expect(await given(made.all[0], { ...water, summary: 'Counts cups' })).toMatchObject({ id: 'a', title: 'Water for all', description: 'Counts cups' });
    expect(made.all[0].revision).toBe(3);
  });
  it('is something new when that one is gone', async () => expect(await given(null, water)).toMatchObject({ title: 'Water' }));
});

describe('stopping', () => {
  const what = () => ({ name: 'Water', note: vi.fn() });
  beforeEach(() => fill([{ id: 'a', kind: 'module', title: 'Water', content: {}, mine: true }]));
  it('asks first', async () => {
    const [no, yes] = [what(), what()];
    kit.confirm.mockResolvedValueOnce(false);
    expect([await stop(no, 'a'), made.all.length, no.note.mock.calls.length]).toEqual([false, 1, 0]);
    kit.confirm.mockResolvedValueOnce(true);
    expect([await stop(yes, 'a'), made.all.length, yes.note.mock.calls]).toEqual([true, 0, [[null]]]);
  });
  it('is right also when it was gone already, and not when it failed', async () => {
    kit.confirm.mockResolvedValue(true);
    expect(await stop(what(), 'b')).toBe(true);
    made.fails = error('network');
    const failed = what();
    expect([await stop(failed, 'a'), failed.note.mock.calls.length]).toEqual([undefined, 0]);
  });
});
