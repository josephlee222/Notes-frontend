import { describe, expect, it, vi } from 'vitest';
import { createList, newId } from './store.js';

/** The server's side, with a clock and timers that only go when they are told to. */
function world() {
  let now = 1_000_000;
  let count = 0;
  const kept = new Map();
  const timers = new Set();
  const calls = [];
  const entry = (key) => (kept.has(key) ? { value: JSON.parse(kept.get(key).text), updated_at: kept.get(key).at } : { value: null, updated_at: null });
  const w = {
    kept,
    calls,
    fail: null,
    slow: null,
    lose: false, // it is done, but the answer never gets here
    clock: () => now,
    storage: Object.fromEntries(
      Object.entries({
        entry,
        list: (prefix) => ({ items: [...kept].filter(([k]) => k.startsWith(prefix)).map(([key, v]) => ({ key, updated_at: v.at })) }),
        set: (key, value, { updatedAt } = {}) => {
          if (updatedAt !== undefined && updatedAt !== entry(key).updated_at) throw Object.assign(new Error('changed'), { code: 'conflict', data: entry(key) });
          kept.set(key, { text: JSON.stringify(value), at: `t${++count}` });
          return { updated_at: `t${count}` };
        },
        delete: (key) => kept.delete(key),
      }).map(([name, fn]) => [
        name,
        async (...args) => {
          calls.push([name, ...args]);
          if (w.slow) await w.slow(name);
          if (w.fail) throw Object.assign(new Error('no'), { code: w.fail });
          const answer = fn(...args);
          if (w.lose) throw Object.assign(new Error('no'), { code: 'network' });
          return answer;
        },
      ]),
    ),
    wait: (fn, ms) => {
      const t = { fn, at: now + ms };
      timers.add(t);
      return t;
    },
    stop: (t) => timers.delete(t),
    /** Let time go by, with all that happens in it. */
    async pass(ms) {
      const end = now + ms;
      for (;;) {
        await settle();
        const next = [...timers].sort((a, b) => a.at - b.at)[0];
        if (!next || next.at > end) break;
        now = Math.max(now, next.at);
        timers.delete(next);
        next.fn();
      }
      now = end;
      await settle();
    },
  };
  return w;
}
const settle = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
const device = (w, more = {}) => createList({ storage: w.storage, key: 'b:1', wait: w.wait, stop: w.stop, clock: w.clock, ...more });
const values = (list) => Object.fromEntries(list.all.map(([id, v]) => [id, v.n]).sort());
const inStore = (w) => JSON.parse(w.kept.get('b:1').text);

describe('a list of things', () => {
  it('saves the first change at once, and what follows together', async () => {
    const w = world();
    const a = device(w);
    await a.look();
    expect(a.ready).toBe(true);
    a.set({ x: { n: 1 } });
    await w.pass(1);
    expect(inStore(w).kept).toEqual({ x: { n: 1, at: 1_000_000 } });
    for (let n = 2; n < 9; n++) {
      a.set({ x: { n } });
      await w.pass(50);
    }
    await w.pass(2000);
    expect(w.calls.filter(([name]) => name === 'set')).toHaveLength(2);
    expect(inStore(w).kept.x.n).toBe(8);
    expect(a.pending).toBe(false);
  });

  it('puts two devices together, thing by thing', async () => {
    const w = world();
    const heard = vi.fn();
    const [a, b] = [device(w), device(w, { onChange: heard })];
    await Promise.all([a.look(), b.look()]);
    a.set({ x: { n: 1 }, y: { n: 1 } });
    await w.pass(20_000);
    b.set({ z: { n: 3 }, x: { n: 2 } });
    await w.pass(2000);
    expect(heard).toHaveBeenCalledWith(['y']);
    expect(values(b)).toEqual({ x: 2, y: 1, z: 3 });
    await w.pass(20_000);
    a.set({ y: null });
    await w.pass(2000);
    await b.look({ again: true });
    expect([values(a), values(b)]).toEqual([{ x: 2, z: 3 }, { x: 2, z: 3 }]);
    expect(inStore(w).gone).toHaveProperty('y');
  });

  it('writes over nothing that another device kept meanwhile, however short that was ago', async () => {
    const w = world();
    const [a, b] = [device(w), device(w)];
    await Promise.all([a.look(), b.look()]);
    a.set({ x: { n: 1 } });
    await w.pass(10);
    b.set({ y: { n: 2 } }); // it hasn't seen the other's
    await w.pass(10);
    expect(Object.keys(inStore(w).kept).sort()).toEqual(['x', 'y']);
    expect(values(b)).toEqual({ x: 1, y: 2 });
    const calls = w.calls.length;
    a.set({ x: { n: 3 } }); // and this device is gone after that
    await w.pass(2000);
    expect(values(a)).toEqual({ x: 3, y: 2 });
    expect(inStore(w).kept).toMatchObject({ x: { n: 3 }, y: { n: 2 } });
    expect(w.calls.length).toBe(calls + 2);
  });

  it('doesn’t take its own save for another device’s when the answer got lost', async () => {
    const w = world();
    const [a, b] = [device(w), device(w)];
    await a.look();
    a.set({ x: { n: 1, text: 'Milk' } });
    await w.pass(2000);
    await b.look();
    w.lose = true;
    a.set({ x: { n: 5, text: 'Milk' } });
    await w.pass(1);
    expect(inStore(w).kept.x.n).toBe(5);
    a.set({ x: { n: 1, text: 'Milk' } }); // (undone, before it is tried again)
    w.lose = false;
    await w.pass(60_000);
    expect([a.get('x').n, inStore(w).kept.x.n, a.pending]).toEqual([1, 1, false]);
    // What another device does is still put together with it.
    await b.look({ again: true });
    b.set({ x: { n: 1, text: 'Bread' } });
    await w.pass(2000);
    a.set({ x: { n: 7, text: 'Milk' } });
    await w.pass(60_000);
    expect(a.get('x')).toEqual({ n: 7, text: 'Bread' });
  });

  it('says whether a thing was taken away, and whether that was later', async () => {
    const w = world();
    const a = device(w);
    await a.look();
    a.set({ x: { n: 1 } });
    await w.pass(10);
    expect(a.gone('x')).toBe(false);
    const before = w.clock();
    await w.pass(10);
    a.set({ x: null });
    expect([a.gone('x'), a.gone('x', before), a.gone('x', w.clock()), a.gone('y')]).toEqual([true, true, false, false]);
  });

  it('keeps both when each device changed something else about the same thing', async () => {
    const w = world();
    const heard = vi.fn();
    const [a, b] = [device(w, { onChange: heard }), device(w)];
    await a.look();
    a.set({ x: { n: 1, text: 'Milk' }, y: { n: 1, text: 'Milk' } });
    await w.pass(2000);
    await b.look();
    b.set({ x: { n: 1, text: 'Milk, bread' }, y: { n: 2, text: 'Bread' } });
    await w.pass(2000);
    a.set({ x: { n: 5, text: 'Milk' }, y: { n: 5, text: 'Milk' } }); // (moved, without having seen the words)
    await w.pass(2000);
    expect(heard).toHaveBeenCalledWith(['x', 'y']);
    expect([a.get('x'), a.get('y')]).toEqual([{ n: 5, text: 'Milk, bread' }, { n: 5, text: 'Bread' }]);
    await b.look({ again: true });
    expect([b.get('x'), b.get('y')]).toEqual([a.get('x'), a.get('y')]);
    // The other way round: what the other device did is the later one.
    a.set({ x: { n: 6, text: 'Milk, bread' } });
    w.fail = 'network';
    await w.pass(10);
    w.fail = null;
    b.set({ x: { n: 5, text: 'Eggs' } });
    await w.pass(30_000);
    await b.look({ again: true });
    expect([a.get('x'), b.get('x')]).toEqual([{ n: 6, text: 'Eggs' }, { n: 6, text: 'Eggs' }]);
  });

  it('sends a change again that another device wrote over', async () => {
    const w = world();
    const [a, b] = [device(w), device(w)];
    await Promise.all([a.look(), b.look()]);
    a.set({ x: { n: 1 } });
    b.set({ y: { n: 2 } }); // neither has seen the other's
    await w.pass(3000);
    await Promise.all([a.look({ again: true }), b.look({ again: true })]);
    await w.pass(3000);
    await Promise.all([a.look({ again: true }), b.look({ again: true })]);
    expect([values(a), values(b)]).toEqual([{ x: 1, y: 2 }, { x: 1, y: 2 }]);
    expect(Object.keys(inStore(w).kept).sort()).toEqual(['x', 'y']);
  });

  it('tries again until it is saved, but not when the storage is full', async () => {
    const w = world();
    const states = [];
    const a = device(w, { onState: (e) => states.push(e?.code || null) });
    await a.look();
    w.fail = 'network';
    a.set({ x: { n: 1 } });
    await w.pass(3000);
    w.fail = null;
    await w.pass(10_000);
    expect([states.at(-1), inStore(w).kept.x.n]).toEqual([null, 1]);
    w.fail = 'storage_full';
    a.set({ x: { n: 2 } });
    await w.pass(5000);
    const tried = w.calls.length;
    await w.pass(200_000);
    expect([w.calls.length, states.at(-1), a.pending]).toEqual([tried, 'storage_full', true]);
    w.fail = null;
    a.set({ x: null });
    await w.pass(1000);
    expect(a.pending).toBe(false);
  });

  it('lets go of what the person deleted in the settings, and keeps what is new', async () => {
    const w = world();
    const a = device(w);
    await a.look();
    a.set({ old: { n: 1 } });
    await w.pass(100_000);
    w.kept.clear();
    a.set({ fresh: { n: 2 } });
    await w.pass(2000);
    expect(values(a)).toEqual({ fresh: 2 });
    expect(Object.keys(inStore(w).kept)).toEqual(['fresh']);
  });

  it('keeps back what isn’t ready yet', async () => {
    const w = world();
    const a = device(w);
    await a.look();
    a.set({ photo: { n: 1, waits: true } });
    await w.pass(2000);
    expect([a.pending, w.kept.size]).toEqual([false, 0]);
    a.set({ x: { n: 2 } });
    await w.pass(2000);
    expect(Object.keys(inStore(w).kept)).toEqual(['x']);
    a.set({ photo: { n: 1 } });
    await w.pass(2000);
    expect(Object.keys(inStore(w).kept).sort()).toEqual(['photo', 'x']);
  });

  it('tries again after a while when the storage was full, without a new change', async () => {
    const w = world();
    const a = device(w);
    await a.look();
    w.fail = 'storage_full';
    a.set({ x: { n: 1 } });
    await w.pass(2000);
    w.fail = null;
    await a.look();
    await w.pass(10);
    expect([a.pending, inStore(w).kept.x.n]).toEqual([false, 1]);
  });

  it('doesn’t write over hours of work on another device to save the last second here', async () => {
    const w = world();
    const [a, b] = [device(w), device(w)];
    await Promise.all([a.look(), b.look()]);
    await w.pass(3_600_000);
    b.set(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`t${i}`, { n: i }])));
    await w.pass(2000);
    let go;
    w.slow = (name) => (name === 'set' && !go ? new Promise((r) => (go = r)) : undefined);
    a.set({ x: { n: 1 } });
    await w.pass(1);
    a.set({ y: { n: 2 } });
    a.flush({ now: true });
    await settle();
    expect(Object.keys(inStore(w).kept).length).toBeGreaterThan(19);
  });

  it('gets the last change out when the page goes, also while it is saving', async () => {
    const w = world();
    const a = device(w);
    await a.look();
    let go;
    w.slow = (name) => (name === 'set' && !go ? new Promise((r) => (go = r)) : undefined);
    a.set({ x: { n: 1 } });
    await w.pass(1);
    a.set({ x: { n: 2 } });
    a.flush({ now: true });
    a.flush({ now: true }); // (a page that goes says so more than once)
    await settle();
    expect(inStore(w).kept.x.n).toBe(2);
    expect(w.calls.filter(([name]) => name === 'set')).toHaveLength(2);
  });

  it('takes nothing for granted about what it finds', async () => {
    for (const odd of [5, 'x', [], { kept: 3, gone: [] }, { v: 9, since: 'x', kept: { a: null, b: 7, c: { n: 1 } }, gone: { d: 'x' } }]) {
      const w = world();
      await w.storage.set('b:1', odd);
      const a = device(w);
      await a.look();
      a.set({ e: { n: 2 } });
      await w.pass(2000);
      expect(values(a).e).toBe(2);
    }
  });

  it('comes to the same on all devices, whatever happens', async () => {
    let seed = 0;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let run = 1; run <= Number(process.env.RUNS || 60); run++) {
      seed = run * 7919;
      const w = world();
      const devices = [device(w), device(w), device(w)];
      const newest = new Map();
      const wrote = (list, things) => {
        list.set(things);
        for (const [id, v] of Object.entries(things)) newest.set(id, { n: v?.n ?? null, at: w.clock() });
      };
      await Promise.all(devices.map((d) => d.look()));
      for (let i = 0; i < 40; i++) {
        const d = devices[Math.floor(random() * 3)];
        const id = `t${Math.floor(random() * 6)}`;
        const what = random();
        if (what < 0.5) wrote(d, { [id]: { n: run * 1000 + i } });
        else if (what < 0.65) wrote(d, { [id]: null });
        else if (what < 0.75) d.look({ again: true }).catch(() => {});
        else if (what < 0.85) w.fail = random() < 0.5 ? 'network' : null;
        else if (what < 0.95) w.slow = random() < 0.5 ? () => new Promise((r) => w.wait(r, Math.floor(random() * 3000))) : null;
        else d.flush({ now: true });
        await w.pass(1 + Math.floor(random() * (random() < 0.3 ? 30_000 : 1500)));
      }
      w.fail = null;
      w.slow = null;
      for (let i = 0; i < 4; i++) {
        await w.pass(60_000);
        await Promise.all(devices.map((d) => d.look({ again: true })));
      }
      const want = Object.fromEntries([...newest].filter(([, v]) => v.n != null).map(([id, v]) => [id, v.n]).sort());
      for (const d of devices) expect(values(d), `run ${run}`).toEqual(want);
      expect(Object.fromEntries(Object.entries(inStore(w).kept).map(([id, v]) => [id, v.n]).sort()), `run ${run}, kept`).toEqual(want);
    }
  });
});

it('gives names that are short and nothing else', () => {
  const names = new Set(Array.from({ length: 2000 }, () => newId()));
  expect(names.size).toBe(2000);
  for (const n of names) expect(n).toMatch(/^[0-9a-z]{9}$/);
});
