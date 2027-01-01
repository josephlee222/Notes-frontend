import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { freshNotes, madeUpServer, RefusedError } from '../../../preview/made-up.js';
import { realNotes } from './realNotes.js';

beforeEach(() => void vi.useFakeTimers({ now: new Date('2027-01-01T12:00:00Z') }));
afterEach(() => void vi.useRealTimers());

/** The app with these notes, and what it was asked. */
function app(notes = freshNotes()) {
  const server = madeUpServer({ notes });
  const asked = [];
  const ask = async (method, params) => {
    asked.push(params?.id || method);
    if (it.fails) throw Object.assign(new Error('No'), { code: it.fails, data: {} });
    return server.answer(method, params);
  };
  const it = {
    server,
    asked,
    fails: null,
    was: JSON.stringify(server.data),
    // (Only what reads is there at all.)
    sdk: { notes: { list: (params) => ask('notes.list', params), get: async (id) => (await ask('notes.get', { id })).note }, labels: { list: async () => (await ask('labels.list')).labels } },
  };
  return it;
}
const own = (more) => {
  const behind = app(more?.notes);
  return { behind, real: realNotes({ sdk: behind.sdk, made: madeUpServer(), most: Infinity, ...more }) };
};
const answered = async (run) => {
  try {
    return await run();
  } catch (error) {
    if (!(error instanceof RefusedError)) throw error;
    return { no: error.code, ...(error.data.note && { note: error.data.note }) };
  }
};
const titles = ({ notes }) => notes.map((n) => n.title);

describe('answers as the made-up server does', () => {
  // The same things are asked of a server and of one that keeps them to itself over the same notes. (Times of now and new ids are other ones in each.)
  const START = Date.parse('2027-01-01T12:00:00Z');
  function teller() {
    const ids = new Map();
    return (answer) =>
      JSON.parse(JSON.stringify(answer), (key, v) => {
        if (/_at$/.test(key) && Date.parse(v) >= START && key !== 'reminder_at') return 'now';
        if (key === 'id' && /^[\da-f-]{36}$/.test(v)) return ids.get(v) || ids.set(v, `new ${ids.size + 1}`).get(v);
        return v;
      });
  }
  /** Numbers that look like chance, and are the same each time. */
  const chance = (seed) => () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
  };
  const MANY = Array.from({ length: 60 }, (_, i) => ({
    title: i % 9 ? `Note ${i} ${['tea', 'rice', 'bus'][i % 3]}` : '',
    content: `${i % 2 ? '- [ ] Buy 📅 2027-01-0' + ((i % 8) + 1) : 'Green tea'}\n- [x] Done\n![a](https://example.com/${i}.png)`,
    tags: [['Home', 'Work', 'Travel', 'Travel/Japan', 'travel/Rome'][i % 5], ...(i % 4 ? [] : ['Ideas'])],
    pinned: i % 11 === 0,
    archived: i % 7 === 3,
    template: i % 13 === 5,
    locked: i % 17 === 9,
    permission: i % 6 === 4 ? 'view' : 'owner',
  }));

  it.each([1, 2, 3, 4, 5, 6])('whatever is asked, and the notes behind stay as they are (%i)', async (seed) => {
    const notes = freshNotes(MANY);
    const one = madeUpServer({ notes: structuredClone(notes) });
    const { behind, real } = own({ notes });
    const [told, same] = [teller(), teller()];
    const next = chance(seed);
    const any = (list) => list[Math.floor(next() * list.length)];
    const made = [[], []]; // the ids of those that were made
    const some = () => (made[0].length && next() < 0.2 ? { made: Math.floor(next() * made[0].length) } : any(['sample-77', ...notes].slice(next() < 0.05 ? 0 : 1)).id ?? 'sample-77');
    const fields = () => any([{ pinned: true }, { pinned: false }, { archived: next() < 0.5 }, { color: any(['red', null]) }, { tags: any([['Home'], ['Travel', 'New'], []]) }]);
    const words = () => any([{ title: `Tea ${Math.floor(next() * 50)}` }, { content: any(['rice\n- [ ] Cook', '', 'No tea ![b](https://example.com/b.png)']) }]);
    const CALLS = {
      'notes.list': () => ({ ...(next() < 0.4 && { query: any(['tea', 'note', 'rice', 'travel', 'cook']) }), ...(next() < 0.5 && { label: any(['Home', 'Travel', 'Work', 'New']), nested: next() < 0.5 }), ...(next() < 0.4 && { archived: any([true, null]) }), ...(next() < 0.2 && { templates: true }), ...(next() < 0.7 && { limit: any([3, 10, 200]), offset: any([0, 0, 3, 10, 50]) }) }),
      'notes.get': () => ({ id: some() }),
      'notes.create': () => ({ ...words(), ...fields() }),
      'notes.update': () => ({ id: some(), ...(next() < 0.5 ? words() : fields()), ...(next() < 0.1 && { updated_at: 'long ago' }) }),
      'notes.updateMany': () => ({ ids: [some(), some(), some()], ...(next() < 0.5 ? { add_labels: [any(['New', 'Work'])], remove_labels: ['home'] } : { pinned: next() < 0.5 }) }),
      'labels.list': () => ({}),
      'labels.rename': () => ({ from: any(['Travel', 'New', 'Ideas', ' ']), to: any(['Trips', 'Home']) }),
      'storage.set': () => ({ key: 'a', value: next() }),
      'storage.get': () => ({ key: 'a' }),
    };
    const LIST = [...Object.keys(CALLS), 'notes.list', 'notes.list', 'notes.list', 'notes.update', 'notes.updateMany', 'labels.list'];
    const given = (params, which) => JSON.parse(JSON.stringify(params), (_, v) => (v?.made != null ? made[which][v.made] : v));
    for (let i = 0; i < 250; i++) {
      await vi.advanceTimersByTimeAsync(next() < 0.05 ? 60_000 : 7);
      const method = any(LIST);
      const params = CALLS[method]();
      const a = await answered(() => one.answer(method, given(params, 0)));
      const b = await answered(() => real.answer(method, given(params, 1)));
      if (method === 'notes.create') [a, b].forEach((answer, which) => made[which].push(answer.note.id));
      expect({ i, method, params, ...same(b) }).toEqual({ i, method, params, ...told(a) });
    }
    expect(JSON.stringify(behind.server.data)).toBe(behind.was);
  });

  it('gives every note once, page after page, whatever was changed', async () => {
    const { behind, real } = own({ notes: freshNotes(Array.from({ length: 450 }, (_, i) => ({ title: `Note ${i}` }))) });
    await real.answer('notes.updateMany', { ids: ['sample-50', 'sample-210', 'sample-399'], pinned: true });
    await real.answer('notes.update', { id: 'sample-205', archived: true });
    await real.answer('notes.create', { title: 'New' });
    const all = [];
    for (let offset = 0; offset < 600; offset += 200) all.push(...titles(await real.answer('notes.list', { limit: 200, offset })));
    expect(all.slice(0, 4)).toEqual(['Note 49', 'Note 209', 'Note 398', 'New']);
    expect([all.length, new Set(all).size, all.includes('Note 204')]).toEqual([450, 450, false]);
    expect(JSON.stringify(behind.server.data)).toBe(behind.was);
  });
});

describe('what the app says', () => {
  it('is asked once, and again when it is old', async () => {
    const { behind, real } = own();
    await Promise.all([real.answer('notes.list', { limit: 5 }), real.answer('notes.list', { limit: 5 }), real.answer('notes.get', { id: 'sample-1' }), real.answer('notes.get', { id: 'sample-1' })]);
    expect(behind.asked).toEqual(['notes.list', 'sample-1']);
    vi.advanceTimersByTime(11_000);
    await real.answer('notes.list', { limit: 5 });
    await real.answer('notes.get', { id: 'sample-1' });
    expect(behind.asked).toEqual(['notes.list', 'sample-1', 'notes.list']);
  });
  it('is asked at most so often in a minute', async () => {
    const { behind, real } = own({ most: 3 });
    for (const id of ['sample-1', 'sample-2', 'sample-3']) await real.answer('notes.get', { id });
    await expect(real.answer('notes.get', { id: 'sample-4' })).rejects.toMatchObject({ code: 'rate_limited' });
    expect((await real.answer('notes.get', { id: 'sample-1' })).note.title).toBe('Groceries');
    expect(behind.asked).toHaveLength(3);
    vi.advanceTimersByTime(60_000);
    await real.answer('notes.get', { id: 'sample-4' });
  });
  it('goes on to the module when it is no, and is asked again the next time', async () => {
    const { behind, real } = own();
    behind.fails = 'network';
    await expect(real.answer('notes.list', {})).rejects.toMatchObject({ code: 'network', data: {} });
    await expect(real.answer('notes.updateMany', { ids: ['sample-1'], pinned: true })).rejects.toMatchObject({ code: 'network' });
    await expect(real.begin(true)).rejects.toMatchObject({ code: 'network' });
    behind.fails = null;
    expect((await real.answer('notes.list', {})).total).toBe(10);
    expect(await real.begin(true)).toEqual({ empty: false });
  });
  it('can come to an end', async () => {
    const { behind, real } = own();
    const ended = vi.fn();
    real.onEnd(ended);
    await real.begin(true);
    behind.fails = 'consent_needed';
    await expect(real.answer('notes.get', { id: 'sample-4' })).rejects.toMatchObject({ code: 'consent_needed', data: {} });
    expect(ended).toHaveBeenCalledTimes(1);
  });
  it('is truer about a text than what is found out here', async () => {
    const notes = freshNotes([{ title: 'Photo', content: '* [X] One\n![a](/uploads/a.png)' }]);
    const { behind, real } = own({ notes });
    const { list } = behind.sdk.notes;
    const said = { tasks: { done: 1, total: 1 }, excerpt: 'One.', image: 'https://notes.example/uploads/a.png?w=320' };
    behind.sdk.notes.list = async (params) => list(params).then(({ notes: all, total }) => ({ total, notes: all.map((n) => ({ ...n, ...said })) }));
    await real.answer('notes.list', {});
    await real.answer('notes.update', { id: 'sample-1', pinned: true });
    expect((await real.answer('notes.list', {})).notes[0]).toMatchObject({ pinned: true, ...said });
    await real.answer('notes.update', { id: 'sample-1', content: 'Two\n![a](/uploads/a.png)' });
    expect((await real.answer('notes.list', {})).notes[0]).toMatchObject({ tasks: null, excerpt: 'Two', image: said.image });
    await real.answer('notes.update', { id: 'sample-1', content: '![b](https://example.com/b.png)' });
    expect((await real.answer('notes.list', {})).notes[0].image).toBe('https://example.com/b.png');
  });
});

describe('what is changed', () => {
  it('is told here, and gone with a new start', async () => {
    const { behind, real } = own();
    const [wrote, heard] = [vi.fn(), vi.fn()];
    real.onWrite(wrote);
    real.watch(heard);
    await real.begin(true);
    expect(real.beside.title).toBe('Meeting with the school');
    real.change(real.beside.id, { title: 'Typed' });
    expect(wrote).toHaveBeenCalledWith({ left: 0 });
    await vi.advanceTimersByTimeAsync(200);
    expect(heard.mock.calls[0][0]).toMatchObject([{ id: real.beside.id, type: 'updated' }]);
    expect(titles(await real.answer('notes.list', { limit: 1 }))).toEqual(['Typed']);
    await real.take('sample-2');
    real.startAfresh();
    expect([real.data.notes, real.beside]).toEqual([[], null]);
    await real.begin(true);
    expect(real.beside.title).toBe('Trip to Kyoto'); // (the same one is beside it)
    expect(titles(await real.answer('notes.list', { limit: 1 }))).toEqual(['Meeting with the school']);
    expect(JSON.stringify(behind.server.data)).toBe(behind.was);
  });
  it('takes a new name of a label to the first 200 notes, and says so', async () => {
    const { real } = own({ notes: freshNotes(Array.from({ length: 230 }, (_, i) => ({ title: `Note ${i}`, tags: ['Old'] }))) });
    const wrote = vi.fn();
    real.onWrite(wrote);
    expect(await real.answer('labels.rename', { from: 'old', to: 'New' })).toEqual({ changed: 200 });
    expect(wrote).toHaveBeenLastCalledWith({ left: 30 });
    expect((await real.answer('labels.list')).labels).toEqual([{ name: 'New', count: 200 }, { name: 'Old', count: 30 }]);
  });
  it('keeps what the module stores with the made-up server', async () => {
    const made = madeUpServer();
    const real = realNotes({ sdk: app().sdk, made });
    await real.answer('storage.set', { key: 'a', value: 1 });
    expect(real.data.storage).toBe(made.data.storage);
    expect(made.data.storage.a.value).toBe(1);
  });
});

describe('the note beside', () => {
  it('is the newest that can be read, and there is always one', async () => {
    const { real } = own({ notes: freshNotes([{ locked: true }, { title: 'Second' }]) });
    await real.begin(false);
    expect(real.beside).toBe(null);
    await real.begin(true);
    expect(real.beside.title).toBe('Second');
    const none = own({ notes: [] }).real;
    expect(await none.begin(true)).toEqual({ empty: true });
    expect(none.beside).toMatchObject({ title: '', content: '' });
    expect((await none.answer('notes.list', {})).total).toBe(0);
  });
  it('can be looked for', async () => {
    const { real } = own();
    expect(titles({ notes: await real.search('kyoto') })).toEqual(['Trip to Kyoto']);
    expect(await real.search('')).toHaveLength(10);
    expect((await real.look('sample-3')).title).toBe('Pancakes');
    expect(await real.look('nobody')).toBe(null);
  });
});
