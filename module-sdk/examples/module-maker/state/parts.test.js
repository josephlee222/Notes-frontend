// @vitest-environment jsdom
// How parts of one's own are kept: in which order, on two devices, and after they were deleted.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { error, server, storage } from './testing.js';

vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage }));

const device = async () => {
  vi.resetModules();
  const [all, { newProject, putPart }] = [await import('./parts.js'), await import('../model/project.js')];
  await all.parts.load();
  const own = (text) => putPart(newProject({ name: 'hello', data: { count: { kind: 'number', start: 0 } } }), { type: 'text', name: 'hello', props: { text } }, { screen: 'main' });
  const names = () => Object.values(all.parts.value).map(({ name }) => name);
  const textOf = async (key) => (await all.partBody(key)).screens.main.parts[0].props.text;
  return { ...all, own, names, textOf };
};
const card = (name) => ({ name, icon: '', from: 'water', part: 'hello' });
const keyOf = ({ parts }) => Object.keys(parts.value)[0];
const sent = (what) => server.calls.filter((call) => call.startsWith(what));

beforeEach(() => {
  vi.stubGlobal('CompressionStream', undefined); // (jsdom has nothing to read what is packed)
  Object.assign(server, { kept: new Map(), fails: null, calls: [], count: 0 });
});
afterEach(() => vi.unstubAllGlobals());

describe("parts of one's own", () => {
  it('writes the body before the card', async () => {
    const one = await device();
    await one.savePart(one.own('Hi'), card('Hello'));
    const key = keyOf(one);
    expect(sent('set')).toEqual([`set o:${key}`, 'set parts']);
    expect(one.parts.value[key]).toMatchObject({ name: 'Hello', icon: '', type: 'text', about: '', data: ['count'], from: 'water', part: 'hello', at: expect.any(Number), size: expect.any(Number) });
    // (Where that fails there is no card for something that isn't there.)
    server.fails = (method, at) => method === 'set' && at.startsWith('o:') && error('unavailable');
    await expect(one.savePart(one.own('Bye'), card('Bye'))).rejects.toThrow('unavailable');
    expect(one.names()).toEqual(['Hello']);
  });
  it('is fetched once, and again when it is another', async () => {
    const one = await device();
    await one.savePart(one.own('Hi'), card('Hello'));
    const key = keyOf(one);
    const two = await device();
    expect([await two.textOf(key), await two.textOf(key)]).toEqual(['Hi', 'Hi']);
    expect(sent('get o:')).toHaveLength(1);
    await one.savePart(one.own('Hi there'), card('Hello'), key);
    await two.parts.load();
    expect(await two.textOf(key)).toBe('Hi there');
    server.kept.delete(`o:${key}`);
    await expect((await device()).partBody(key)).rejects.toMatchObject({ code: 'gone' });
  });
  it('two devices', async () => {
    const [one, two] = [await device(), await device()];
    await one.savePart(one.own('Hi'), card('One'));
    await two.savePart(two.own('Hi'), card('Two'));
    await vi.waitFor(async () => {
      await one.parts.load();
      expect(one.names().sort()).toEqual(['One', 'Two']);
    });
  });
  it('brings back', async () => {
    const one = await device();
    const undo = await one.savePart(one.own('Hi'), card('Hello'));
    const key = keyOf(one);
    const before = { ...one.parts.value[key] };
    const back = await one.savePart(one.own('Bye'), card('Bye'), key);
    expect([one.names(), await one.textOf(key)]).toEqual([['Bye'], 'Bye']);
    await back();
    expect([one.parts.value[key], await one.textOf(key)]).toEqual([before, 'Hi']);
    const again = await one.removePart(key);
    expect([one.names(), server.kept.has(`o:${key}`)]).toEqual([[], false]);
    await again();
    expect([one.parts.value[key], await one.textOf(key)]).toEqual([before, 'Hi']);
    await undo();
    expect([one.names(), server.kept.has(`o:${key}`)]).toEqual([[], false]);
  });
  it('leaves nothing where there is no room for the card', async () => {
    const one = await device();
    await one.savePart(one.own('Hi'), card('Hello'));
    const key = keyOf(one);
    const before = structuredClone([...server.kept].map(([at, { value }]) => [at, value]));
    const room = JSON.stringify(one.parts.value).length + 20;
    server.fails = (method, at) => method === 'set' && at === 'parts' && JSON.stringify(one.parts.value).length > room && error('storage_full');
    await expect(one.savePart(one.own('Bye'), card('Bye'))).rejects.toThrow('storage_full');
    expect([one.names(), one.parts.error]).toEqual([['Hello'], null]);
    await expect(one.savePart(one.own('Bye'), card('x'.repeat(40)), key)).rejects.toThrow('storage_full');
    await one.parts.flush();
    expect([...server.kept].map(([at, { value }]) => [at, value])).toEqual(before);
  });
  it('is deleted as a whole or not at all', async () => {
    const one = await device();
    await one.savePart(one.own('Hi'), card('Hello'));
    const key = keyOf(one);
    for (const what of ['set parts', `delete o:${key}`]) {
      server.fails = (method, at) => `${method} ${at}` === what && error('unavailable');
      await expect(one.removePart(key)).rejects.toThrow('unavailable');
      server.fails = null;
      await one.parts.flush();
      const two = await device();
      expect([two.names(), await two.textOf(key)]).toEqual([['Hello'], 'Hi']);
    }
    server.calls.length = 0;
    await one.removePart(key);
    expect(server.calls).toEqual([`get o:${key}`, 'set parts', `delete o:${key}`]);
  });
  it('stays deleted when another device gives it another name, and comes back when that saves it again', async () => {
    const [one, two] = [await device(), await device()];
    await one.savePart(one.own('Hi'), card('Hello'));
    const key = keyOf(one);
    await two.parts.load();
    await one.removePart(key);
    two.changePart(key, { name: 'Hi' });
    await two.parts.flush();
    await two.parts.flush();
    expect([two.names(), server.kept.get('parts').value]).toEqual([[], {}]);

    const bringBack = await (await one.savePart(one.own('Hi'), card('Hello')), one.removePart(keyOf(one)));
    await bringBack();
    await one.parts.flush();
    const again = keyOf(one);
    await two.parts.load();
    await one.removePart(again);
    await two.savePart(two.own('Bye'), card('Bye'), again);
    expect([server.kept.get('parts').value[again].name, await two.textOf(again)]).toEqual(['Bye', 'Bye']);
  });
  it('renames without writing the body', async () => {
    const one = await device();
    await one.savePart(one.own('Hi'), card('Hello'));
    server.calls.length = 0;
    one.changePart(keyOf(one), { name: 'Hi' });
    await one.parts.flush();
    expect([one.names(), server.calls]).toEqual([['Hi'], ['set parts']]);
    one.changePart('other', { name: 'No' });
    expect(one.names()).toEqual(['Hi']);
  });
});
