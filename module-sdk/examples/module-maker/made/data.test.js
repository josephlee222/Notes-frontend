// @vitest-environment jsdom
// The module's data as it goes on for a while: two devices, days that go by, a server that fails, and things that code still holds on to.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const noon = (day) => new Date(`${day}T12:00:00`);
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const copy = (v) => JSON.parse(JSON.stringify(v));

/** What the app keeps: storage for one person, and the text of one block. */
function makeServer() {
  let count = 0;
  const it = {
    kept: new Map(), code: '', editable: true, fails: null, sets: 0, devices: new Set(),
    storage: {
      entry: async (key) => {
        if (it.fails) throw it.fails;
        return copy(it.kept.get(key) || { value: null, updated_at: null });
      },
      async set(key, value, { updatedAt } = {}) {
        it.sets++;
        if (it.fails) throw it.fails;
        const now = it.kept.get(key) || { value: null, updated_at: null };
        if (updatedAt !== undefined && updatedAt !== now.updated_at) throw Object.assign(new Error('conflict'), { code: 'conflict', data: copy(now) });
        it.kept.set(key, { value: copy(value), updated_at: `t${++count}` });
        return { updated_at: `t${count}` };
      },
    },
    get data() {
      return it.kept.get('$data')?.value;
    },
  };
  return it;
}
/** The module on one device: data.js with an app of its own around it. */
async function device(server, fields, { isBlock = false } = {}) {
  vi.resetModules();
  let shown = { code: server.code, editable: server.editable };
  const block = {
    async update(code) {
      const was = shown.code;
      shown = { ...shown, code };
      await null;
      if (!server.editable) {
        shown = { ...shown, code: was };
        throw Object.assign(new Error('no'), { code: 'read_only', data: {} });
      }
      if (server.code !== was) {
        if (shown.code === code) shown = { ...shown, code: was };
        throw Object.assign(new Error('conflict'), { code: 'conflict', data: {} });
      }
      server.type(code);
    },
    draft: vi.fn(),
  };
  const sdk = { block, storage: server.storage, context: () => shown, connect: async () => ({}), ui: {}, bar: {}, notes: {} };
  vi.doMock('notes-sdk', () => sdk);
  const own = await import('./data.js');
  own.begin(fields);
  if (isBlock) {
    server.devices.add((code) => {
      shown = { ...shown, code };
      own.takeBlock(code);
    });
    server.type = (code) => {
      server.code = code;
      server.devices.forEach((tell) => tell(code));
    };
  }
  await own.load({ isBlock });
  return Object.assign(own, { block });
}

const BOOKS = { books: { kind: 'records', fields: { title: { kind: 'text' } }, start: [] }, done: { kind: 'records', fields: { title: { kind: 'text' } }, start: [] }, n: { kind: 'number', start: 0 } };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(noon('2026-12-30'));
});
afterEach(() => vi.useRealTimers());

describe('things that move', () => {
  it('belong to the list that they are in now', async () => {
    const server = makeServer();
    const { data } = await device(server, BOOKS);
    data.books.push({ title: 'Momo' });
    const book = data.books[0];
    data.done.push(book);
    data.books = [];
    await settle(1000);
    data.done[0].title = 'Kitchen';
    await settle(1000);
    expect(server.data.done[0].title).toBe('Kitchen');
  });
  it('that code holds on to are still the ones on the screen after something newer came', async () => {
    const server = makeServer();
    const here = await device(server, BOOKS);
    here.data.books.push({ title: 'Momo' }, { title: 'Kitchen' });
    await settle(1000);
    const held = here.data.books[1];
    const there = await device(server, BOOKS);
    there.data.books[0].title = 'Momo!';
    await settle(1000);
    here.data.n += 1; // (a conflict: then it takes in what the other one did)
    await settle(1000);
    expect(here.data.books[0].title).toBe('Momo!');
    held.title = 'Snow Country';
    await settle(1000);
    expect(server.data.books.map((b) => b.title)).toEqual(['Momo!', 'Snow Country']);
  });
});

describe('what it starts with', () => {
  it('stays the same things while other data changes', async () => {
    const server = makeServer();
    const { data } = await device(server, { ...BOOKS, books: { ...BOOKS.books, start: [{ title: 'Momo' }, { id: 's1', title: 'Kitchen' }] } });
    const { id } = data.books[0];
    data.n = 1;
    await settle(1000);
    expect([data.books[0].id, id, data.books[1].id]).toEqual(['s2', 's2', 's1']);
  });
  it('is taken again where another kind of thing was kept', async () => {
    const server = makeServer();
    server.kept.set('$data', { value: { n: [1], books: 7, done: [{ id: 'a', title: 'Momo' }, 3], loud: 'yes', gone: 1 }, updated_at: 't0' });
    const { data } = await device(server, { ...BOOKS, loud: { kind: 'text', start: '' } });
    expect(copy(data)).toEqual({ n: 0, books: [], done: [], loud: 'yes' });
  });
});

describe('a thing in two lists', () => {
  it('is two things', async () => {
    const server = makeServer();
    const { data } = await device(server, BOOKS);
    data.books.push({ title: 'Momo' });
    data.done.push(data.books[0]);
    await settle(1000);
    data.books[0].title = 'Kitchen';
    await settle(1000);
    expect([data.done[0].title, server.data.done[0].title, server.data.books[0].title]).toEqual(['Momo', 'Momo', 'Kitchen']);
  });
  it('is the one that was put there when it changes right after that', async () => {
    const server = makeServer();
    const { data } = await device(server, BOOKS);
    data.books.push({ title: 'Momo' });
    const [book] = data.books;
    data.done.push(book);
    book.title = 'Momo, read';
    data.books = data.books.filter((one) => one.id !== book.id);
    await settle(1000);
    book.title += '!';
    await settle(1000);
    expect(server.data).toEqual({ books: [], done: [{ id: book.id, title: 'Momo, read!' }] });
  });
});

describe('a day that ends', () => {
  const DAILY = { glasses: { kind: 'number', start: 0, daily: true }, week: { kind: 'list', start: [] } };
  const tomorrow = async (ms = 31_000) => {
    vi.setSystemTime(noon('2026-12-31'));
    await settle(ms);
  };
  it('starts afresh once, after the module had a look at yesterday', async () => {
    const server = makeServer();
    const here = await device(server, DAILY);
    const told = vi.fn(() => here.data.week.push(here.data.glasses));
    here.onDay(told);
    here.data.glasses = 5;
    await settle(1000);
    await tomorrow();
    await settle(1000);
    expect(told.mock.calls).toEqual([['2026-12-31', '2026-12-30']]);
    expect(server.data).toEqual({ glasses: 0, week: [5], $day: '2026-12-31' });
    const there = await device(server, DAILY);
    await settle(1000);
    expect(copy(there.data)).toEqual({ glasses: 0, week: [5] });
  });
  it('is not mixed up with the day after by a device that comes late', async () => {
    const server = makeServer();
    const late = await device(server, DAILY);
    late.data.glasses = 4;
    await settle(1000);
    late.data.glasses = 5; // (on its way, while the other one begins the new day)
    server.fails = Object.assign(new Error('away'), { code: 'network' });
    await settle(1000);
    server.fails = null;
    vi.setSystemTime(noon('2026-12-31'));
    const early = await device(server, DAILY);
    early.data.glasses += 1;
    await settle(700);
    expect(server.data.glasses).toBe(1);
    await settle(40_000);
    expect([late.data.glasses, server.data]).toEqual([1, { glasses: 1, $day: '2026-12-31' }]);
  });
  it('does not begin again and again where two devices are not in the same country', async () => {
    const server = makeServer();
    vi.setSystemTime(noon('2026-12-31'));
    const tokyo = await device(server, DAILY);
    tokyo.data.glasses = 3;
    await settle(1000);
    vi.setSystemTime(noon('2026-12-30'));
    const london = await device(server, DAILY);
    await settle(1000);
    expect(london.data.glasses).toBe(3);
    // (A clock that was years ahead is another matter.)
    server.kept.set('$data', { value: { glasses: 3, $day: '2031-01-01' }, updated_at: 'tx' });
    const later = await device(server, DAILY);
    await settle(1000);
    expect([later.data.glasses, server.data.$day]).toEqual([0, '2026-12-30']);
  });
});

describe('two devices', () => {
  it('each add the same number to a list', async () => {
    const server = makeServer();
    const fields = { week: { kind: 'list', start: [] } };
    const [a, b] = [await device(server, fields), await device(server, fields)];
    a.data.week.push(3);
    await settle(1000);
    b.data.week.push(3);
    b.data.week.push(3);
    await settle(2000);
    expect(server.data.week).toEqual([3, 3]);
  });
  it('take things away and add some, the ones it started with too', async () => {
    const server = makeServer();
    const fields = { books: { kind: 'records', start: [{ id: 's1', title: 'A' }, { id: 's2', title: 'B' }] } };
    const [a, b] = [await device(server, fields), await device(server, fields)];
    a.data.books.splice(0, 1);
    await settle(1000);
    b.data.books.push({ title: 'C' });
    await settle(2000);
    expect(server.data.books.map((x) => x.title)).toEqual(['B', 'C']);
  });
});

describe('a server that fails', () => {
  it('at first is asked again, and nothing that it keeps is written over', async () => {
    const server = makeServer();
    server.kept.set('$data', { value: { n: 5 }, updated_at: 't0' });
    server.fails = Object.assign(new Error('away'), { code: 'network' });
    let there = null;
    device(server, BOOKS).then((d) => (there = d));
    await settle(20_000);
    expect([there, server.sets]).toEqual([null, 0]);
    server.fails = null;
    await settle(60_000);
    there.data.n += 1;
    await settle(1000);
    expect(server.data.n).toBe(6);
  });
  it('because nobody allowed it is not waited for', async () => {
    const server = makeServer();
    server.fails = Object.assign(new Error('no'), { code: 'consent_needed' });
    const { data, problems } = await device(server, BOOKS);
    data.n += 1;
    await settle(1000);
    expect([data.n, problems.storage.code, server.sets]).toEqual([1, 'consent_needed', 0]);
  });
});

describe('something that can not be kept', () => {
  it('says so, and the screen and the other data go on', async () => {
    const server = makeServer();
    const { data, onData } = await device(server, BOOKS);
    const [told, error] = [vi.fn(), vi.spyOn(console, 'error').mockImplementation(() => {})];
    onData(told);
    data.n = 2;
    data.done.push({ title: 'x', size: 3n });
    await settle(1000);
    expect([server.data.n, told.mock.calls.length, error.mock.calls[0][0]]).toEqual([2, 1, "data.done can't be kept"]);
    error.mockRestore();
  });
  it('the same thing put into two lists is two things', async () => {
    const { data } = await device(makeServer(), BOOKS);
    const book = { id: 'x', title: 'Momo' };
    data.books.push(book);
    data.done.push(book);
    await settle(1000);
    data.done[0].title = 'Momo!';
    expect(data.books[0].title).toBe('Momo');
  });
});

describe('a long list', () => {
  it('is kept once, however often it changes', async () => {
    const server = makeServer();
    const { data, onData } = await device(server, BOOKS);
    data.books = Array.from({ length: 2000 }, (_, i) => ({ title: `Book ${i}` }));
    await settle(1000);
    const told = vi.fn();
    onData(told);
    const sets = server.sets;
    for (const book of data.books) book.title += '!';
    await settle(1000);
    expect([server.sets - sets, told.mock.calls, server.data.books[1999].title]).toEqual([1, [[['books']]], 'Book 1999!']);
  });
});

describe('the text of a block', () => {
  const GOAL = { goal: { kind: 'number', start: 8, keep: 'block' }, week: { kind: 'list', start: [], keep: 'block' }, books: { kind: 'records', start: [], keep: 'block' } };
  it('is changed by two people at once, each another line of it', async () => {
    const server = makeServer();
    server.code = '# ours\ngoal: 8\nweek: [1]';
    const [a, b] = [await device(server, GOAL, { isBlock: true }), await device(server, GOAL, { isBlock: true })];
    a.data.goal = 9;
    b.data.week.push(2);
    await settle(1000);
    expect(server.code).toBe('# ours\ngoal: 9\nweek: [1,2]');
    expect([copy(a.data), copy(b.data)]).toEqual([{ goal: 9, week: [1, 2], books: [] }, { goal: 9, week: [1, 2], books: [] }]);
  });
  it('is read as people write it, and a list is always a list', async () => {
    const server = makeServer();
    server.code = 'goal: lots\nweek: 5\nbooks: {"title":"Momo"}\nbooks: [1]';
    const { data } = await device(server, GOAL, { isBlock: true });
    expect(copy(data)).toEqual({ goal: 0, week: [5], books: [{ id: 's1', title: 'Momo' }] });
    data.goal = 3;
    await settle(1000);
    expect(server.code).toBe('goal: 3\nweek: 5\nbooks: {"title":"Momo"}\nbooks: [1]');
    expect(data.books[0].id).toBe('s1');
  });
  it('goes back to what it says when it can not be changed', async () => {
    const server = makeServer();
    server.code = 'goal: 8';
    server.editable = false;
    const { data, problems } = await device(server, GOAL, { isBlock: true });
    data.goal = 9;
    await settle(1000);
    expect([data.goal, server.code, problems.block.code]).toEqual([8, 'goal: 8', 'read_only']);
  });
});
