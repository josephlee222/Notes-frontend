import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { begin, data, onData, plain, reset } from '../made/data.js';
import { watchData } from './watch.js';

const kit = { data, plain, reset, $onData: onData };
let told;
beforeEach(() => {
  vi.useFakeTimers();
  told = [];
});
afterEach(() => vi.useRealTimers());
const watch = () => watchData({ kit, say: (maker, more) => told.push({ maker, ...more }) });
const last = () => told.at(-1);

describe('the data of a module as it is told', () => {
  it('is all of it at first, and then only what changed', async () => {
    begin({ glasses: { kind: 'number', start: 2 }, name: { kind: 'text', start: 'Mia' } });
    const it = watch();
    it.data({ on: true });
    expect(told).toEqual([{ maker: 'data', all: true, values: { glasses: 2, name: 'Mia' }, more: {} }]);
    for (let i = 0; i < 1000; i++) data.glasses += 1;
    await vi.advanceTimersByTimeAsync(99);
    expect(told).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(2);
    expect(told.slice(1)).toEqual([{ maker: 'data', values: { glasses: 1002 }, more: {} }]);
    it.data({ on: false });
    data.glasses = 5;
    await vi.advanceTimersByTimeAsync(500);
    expect(told).toHaveLength(2);
  });
  it('is cut where it is long, and whole when it is asked for', () => {
    const list = Array.from({ length: 340 }, (_, i) => i);
    begin({ list: { kind: 'list', start: list }, text: { kind: 'text', start: 'a'.repeat(6000) }, short: { kind: 'list', start: [1] } });
    const it = watch();
    it.data({ on: true });
    expect([last().values.list.length, last().values.text.length, last().values.short]).toEqual([100, 5000, [1]]);
    expect(last().more).toEqual({ list: 340, text: 6000 });
    it.get({ name: 'list' });
    expect(last()).toEqual({ maker: 'value', name: 'list', value: list });
  });
  it('leaves out what cannot be told', () => {
    begin({ odd: { kind: 'records', start: [{ id: 'a' }] }, fine: { kind: 'number', start: 1 } });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    [data.odd[0].self] = data.odd;
    watch().data({ on: true });
    expect(last().values).toEqual({ fine: 1 });
    vi.restoreAllMocks();
  });
  it('is changed as the module does it itself', async () => {
    begin({ books: { kind: 'records', fields: { title: { kind: 'text' }, done: { kind: 'yesno' } }, start: [] } });
    const it = watch();
    const heard = [];
    const stop = onData((names) => heard.push(names));
    it.set({ name: 'books', value: [{ title: 'Dune' }] });
    expect(data.books[0]).toMatchObject({ title: 'Dune', done: false, id: expect.any(String) });
    await vi.advanceTimersByTimeAsync(0);
    it.reset({ name: 'books' });
    expect(plain(data.books)).toEqual([]);
    await vi.advanceTimersByTimeAsync(0);
    expect(heard).toEqual([['books'], ['books']]);
    // (One that the project doesn't have any more.)
    it.set({ name: 'gone', value: 1 });
    it.reset({ name: 'gone' });
    stop();
  });
});
