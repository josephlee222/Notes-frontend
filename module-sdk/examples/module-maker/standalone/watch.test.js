import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { begin, data, onData, plain, reset } from '../made/data.js';
import { makeTrace, short, watchData } from './watch.js';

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

describe('the trace', () => {
  function trace() {
    const say = vi.fn();
    return { ...makeTrace({ count: 9, say }), say, told: () => (vi.advanceTimersByTime(50), say.mock.calls.splice(0).map(([, what]) => what)) };
  }
  it('tells what ran, in its order, each once with how often', () => {
    const { at, saw, told } = trace();
    for (let n = 0; n < 1e6; n++) {
      at(3);
      at(2);
      saw(2, n);
    }
    at(1);
    expect(saw(1, 'a')).toBe('a');
    expect(told()).toEqual([{ rows: [[3, 1e6], [2, 1e6, { kind: 'number', v: 999999 }], [1, 1, { kind: 'text', v: 'a' }]], pressed: [] }]);
    expect(told()).toEqual([]);
    at(3);
    expect(told()).toEqual([{ rows: [[3, 1]], pressed: [] }]);
  });
  it('sends no more often than every 50 ms', () => {
    const { at, say } = trace();
    for (let ms = 0; ms < 1000; ms++) {
      at(ms % 9);
      vi.advanceTimersByTime(1);
    }
    expect(say.mock.calls.length).toBeLessThanOrEqual(20);
  });
  it('runs a function that it was given by its name as an event', () => {
    const { on, told } = trace();
    expect(on(4, (a, b) => a + b)(1, 2)).toBe(3);
    expect(on(5, undefined)).toBe(undefined);
    expect(told()[0].rows).toEqual([[4, 1]]);
  });
  it('says values in short, and never fails at one', () => {
    const broken = { get title() { throw new Error('no'); } };
    expect([true, 4, '', 'x'.repeat(61), [1, 2], { id: 'a', n: 1, title: 'Dune' }, { id: 'a' }, null, undefined].map(short)).toEqual([
      { kind: 'yesno', v: true }, { kind: 'number', v: 4 }, { kind: 'text', v: '' }, { kind: 'text', v: `${'x'.repeat(60)}…` }, { kind: 'list', v: 2 }, { kind: 'thing', v: 'Dune' }, { kind: 'thing' }, { kind: 'nothing' }, { kind: 'nothing' },
    ]);
    expect([() => {}, Promise.resolve(1), Symbol('x'), broken].map(short)).toEqual([{ kind: 'thing' }, { kind: 'thing' }, { kind: 'thing' }, undefined]);
  });
  it('tells what was pressed, from the inside out', () => {
    const { press, told } = trace();
    const part = (name, up = null) => ({ dataset: { part: name }, closest: () => part(name, up), parentElement: up && { closest: () => up }, matches: () => name === 'title' });
    press({ type: 'click', target: part('remove', part('list')) });
    press({ type: 'keydown', key: 'Enter', target: part('title') });
    press({ type: 'keydown', key: 'a', target: part('title') });
    press({ type: 'keydown', key: 'Enter', target: part('add') }); // (a click comes of that one)
    press({ type: 'click', target: { closest: () => null } });
    expect(told()).toEqual([{ rows: [], pressed: [{ parts: ['remove', 'list'], enter: false }, { parts: ['title'], enter: true }] }]);
  });
});
