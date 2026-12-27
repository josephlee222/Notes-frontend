import { beforeEach, describe, expect, it, vi } from 'vitest';

let session = new AbortController();
vi.mock('../session', () => ({ sessionSignal: () => session.signal }));
const { changeQueue } = await import('./changeQueue');

// A list of switches, a server that answers when the test says so, and everything that was on screen.
const flip = (list, { id, on }) => list.map((m) => (m.id === id ? { ...m, on } : m));
const text = (list) => list.map((m) => +m.on).join('');
let truth, shown, seen, calls, queue, view;
const settle = () => new Promise((r) => setTimeout(r));
beforeEach(() => {
  session = new AbortController();
  truth = ['a', 'b', 'c'].map((id) => ({ id, on: true }));
  shown = truth;
  seen = [];
  calls = [];
  queue = changeQueue({ apply: flip, reload: async () => truth });
  view = { get: () => shown, show: (list) => (seen.push(text(list)), (shown = list)) };
});
/** The server's side of a switch: done when it is asked, answered when the test calls ok() or no(). */
const ask = (id, on) =>
  queue(
    view,
    { id, on },
    () =>
      new Promise((ok, no) => {
        truth = flip(truth, { id, on });
        const mine = truth;
        calls.push({ id, on, ok: () => ok(mine), no: () => ((truth = flip(truth, { id, on: !on })), no(new Error('No'))) });
      }),
  );

describe('changes on their way to the server', () => {
  it('several switches in a row stay where they were put', async () => {
    const all = [ask('a', false), ask('b', false), ask('c', false)];
    expect(text(shown)).toBe('000');
    for (let i = 0; i < 3; i++) {
      await settle();
      expect(calls).toHaveLength(i + 1); // one after another
      calls[i].ok();
    }
    await Promise.all(all);
    expect(seen).toEqual(['011', '001', '000', '000', '000', '000']);
  });

  it('a switch flipped back before the answer ends as it was left, here and on the server', async () => {
    const off = ask('a', false);
    await settle();
    const on = ask('a', true);
    expect(text(shown)).toBe('111');
    calls[0].ok(); // late, and about the state before
    await off;
    expect(text(shown)).toBe('111');
    await settle();
    calls[1].ok();
    await on;
    expect(text(shown)).toBe('111');
    expect(text(truth)).toBe('111');
  });

  it('a refusal takes back only its own switch, at once', async () => {
    const all = [ask('a', false), ask('b', false)];
    const said = expect(all[0]).rejects.toThrow('No');
    await settle();
    calls[0].no();
    await said;
    expect(text(shown)).toBe('101');
    await settle();
    calls[1].ok();
    await all[1];
    expect(text(shown)).toBe('101');
  });

  it('takes in what else the server says after a refusal', async () => {
    const all = ask('a', false);
    const said = expect(all).rejects.toThrow();
    await settle();
    calls[0].no();
    truth = flip(truth, { id: 'c', on: false }); // the admin turned it off
    await said;
    await settle();
    expect(text(shown)).toBe('110');
  });

  it('a list asked for in between goes behind the switches, and shows with the later ones in it', async () => {
    const all = [ask('a', false), queue(view, null, async () => truth), ask('b', false)];
    expect(text(shown)).toBe('001');
    await settle();
    calls[0].ok();
    await all[1];
    expect(text(shown)).toBe('001');
    await settle();
    calls[1].ok();
    await all[2];
    expect(text(shown)).toBe('001');
  });

  it('shows on the page that is there now, and nothing before there is a list', async () => {
    shown = undefined;
    const first = queue(view, null, async () => truth);
    expect(seen).toEqual([]);
    await first;
    expect(text(shown)).toBe('111');
    const other = { get: () => shown, show: vi.fn() };
    const off = ask('a', false);
    const list = queue(other, null, async () => truth);
    await settle();
    calls[0].ok();
    await Promise.all([off, list]);
    expect(text(other.show.mock.lastCall[0])).toBe('011');
  });

  it('sends nothing more once the person signed out', async () => {
    const all = [ask('a', false), ask('b', false)];
    const said = all.map((p) => expect(p).rejects.toThrow());
    await settle();
    session.abort();
    calls[0].no();
    await Promise.all(said);
    expect(calls).toHaveLength(1);
  });

  it('asks once more a little later when there was no answer: an install may still be under way', async () => {
    vi.useFakeTimers();
    const lost = queue(view, null, () => Promise.reject(Object.assign(new Error('Network unavailable'), { status: 0 })));
    await expect(lost).rejects.toThrow('Network');
    await vi.advanceTimersByTimeAsync(1000);
    truth = [...truth, { id: 'new', on: true }];
    expect(text(shown)).toBe('111');
    await vi.advanceTimersByTimeAsync(5000);
    expect(text(shown)).toBe('1111');
    vi.useRealTimers();
  });
});
