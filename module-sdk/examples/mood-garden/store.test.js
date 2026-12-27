import { describe, expect, it } from 'vitest';
import { createStore, merge, MOST_WORDS } from './store.js';

/** A server for one person, and devices that use it. Time only goes on when tick() says so. */
function world() {
  const kept = new Map();
  let now = 1_000_000;
  let stamp = 0;
  const later = [];
  const server = { fail: null, calls: [], before: null };
  const storage = (name) => {
    const call = async (method, key, run) => {
      server.calls.push(`${name} ${method} ${key}`);
      await server.before?.(method, key);
      if (server.fail) throw Object.assign(new Error('no'), { code: server.fail });
      return run();
    };
    return {
      list: (prefix) => call('list', prefix, () => ({ items: [...kept].filter(([k]) => k.startsWith(prefix)).map(([key, v]) => ({ key, updated_at: v.at })) })),
      get: (key, fallback) => call('get', key, () => (kept.has(key) ? structuredClone(kept.get(key).value) : fallback)),
      set: (key, value) => call('set', key, () => (kept.set(key, { value: structuredClone(value), at: `s${++stamp}` }), { updated_at: `s${stamp}` })),
    };
  };
  const settle = async () => {
    for (let i = 0; i < 40; i++) await Promise.resolve();
  };
  return {
    kept,
    server,
    device: (name) => createStore({ storage: storage(name), clock: () => now, wait: (fn, ms) => later.push({ fn, at: now + ms }) }),
    async tick(ms = 0) {
      const end = now + ms;
      await settle();
      for (;;) {
        later.sort((a, b) => a.at - b.at);
        if (!later.length || later[0].at > end) break;
        const { fn, at } = later.shift();
        now = Math.max(now, at);
        fn();
        await settle();
      }
      now = end;
      await settle();
    },
  };
}

describe('a garden', () => {
  it('keeps a day at once, and shows it on another device', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh();
    expect([a.ready('2026-12'), a.months]).toEqual([true, []]);
    a.set('2026-12-27', { mood: 4 });
    expect(a.get('2026-12-27')).toEqual({ mood: 4, words: '' });
    await w.tick();
    a.set('2026-12-27', { words: 'A walk' });
    await w.tick(1000);
    expect(w.kept.get('m:2026-12').value.d['27'].slice(0, 2)).toEqual([4, 'A walk']);
    const b = w.device('b');
    await b.refresh();
    expect(b.ready('2026-12')).toBe(false);
    await b.open(['2026-12']);
    expect(b.daysIn('2026-12')).toEqual([{ day: '2026-12-27', mood: 4, words: 'A walk' }]);
    expect(b.months).toEqual(['2026-12']);
  });

  it('sends words when typing pauses, all in one go', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh();
    a.set('2026-12-27', { mood: 4 });
    await w.tick();
    const before = w.server.calls.length;
    for (const words of ['A', 'A w', 'A walk']) {
      a.set('2026-12-27', { words }, { soon: 600 });
      await w.tick(100);
    }
    expect(w.server.calls.length).toBe(before);
    await w.tick(600);
    expect(w.server.calls.filter((c) => c.includes('set'))).toHaveLength(2);
    expect(w.kept.get('m:2026-12').value.d['27'][1]).toBe('A walk');
    expect(a.pending).toBe(false);
  });

  it('adds up what two devices did in the same month', async () => {
    const w = world();
    const [a, b] = [w.device('a'), w.device('b')];
    for (const s of [a, b]) {
      await s.refresh();
      await s.open(['2026-12']);
    }
    await w.tick(60_000);
    a.set('2026-12-26', { mood: 2 });
    await w.tick(10_000);
    b.set('2026-12-27', { mood: 5 });
    await w.tick(10_000);
    expect(Object.keys(w.kept.get('m:2026-12').value.d)).toEqual(['26', '27']);
    await a.refresh();
    expect(a.daysIn('2026-12').map((d) => d.mood)).toEqual([2, 5]);
    // The later change to one day counts, also when it takes the plant out.
    b.remove('2026-12-26');
    await w.tick(10_000);
    await a.refresh();
    expect(a.get('2026-12-26')).toBe(null);
  });

  it('puts back what was taken out', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh();
    a.set('2026-12-27', { mood: 4, words: 'x' });
    const back = a.remove('2026-12-27');
    expect(a.get('2026-12-27')).toBe(null);
    await w.tick(1000);
    back();
    await w.tick(1000);
    expect(a.get('2026-12-27')).toEqual({ mood: 4, words: 'x' });
    expect(w.kept.get('m:2026-12').value.d['27'].slice(0, 2)).toEqual([4, 'x']);
  });

  it('never writes over a month it has not read', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh();
    a.set('2026-11-03', { mood: 1 });
    await w.tick(60_000);
    const b = w.device('b');
    b.set('2026-11-04', { mood: 3 }); // before anything was read
    await w.tick(1000);
    expect(Object.keys(w.kept.get('m:2026-11').value.d)).toEqual(['3', '4']);
  });

  it('tries again until it is saved, and says so meanwhile', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh();
    w.server.fail = 'network';
    a.set('2026-12-27', { mood: 4 });
    await w.tick();
    expect([a.problem.code, a.pending]).toEqual(['network', true]);
    await w.tick(3000);
    a.set('2026-12-27', { words: 'still here' });
    await w.tick(3000);
    w.server.fail = null;
    await w.tick(40_000);
    expect([a.problem, a.pending]).toEqual([null, false]);
    expect(w.kept.get('m:2026-12').value.d['27'].slice(0, 2)).toEqual([4, 'still here']);
  });

  it('keeps a change made while it is saving', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh();
    let once = true;
    w.server.before = (method) => {
      if (method !== 'set' || !once) return;
      once = false;
      a.set('2026-12-27', { mood: 5 });
    };
    a.set('2026-12-27', { mood: 1 });
    await w.tick(1000);
    expect(w.kept.get('m:2026-12').value.d['27'][0]).toBe(5);
    expect(a.pending).toBe(false);
  });

  it('forgets a month that was deleted in the settings', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh();
    a.set('2026-12-27', { mood: 4 });
    await w.tick(1000);
    w.kept.clear();
    await a.refresh();
    expect([a.get('2026-12-27'), a.months]).toEqual([null, []]);
  });

  it('leaves out what it cannot read', async () => {
    const w = world();
    w.kept.set('m:2026-12', { at: 's0', value: { v: 1, d: { 1: [9, 'x', 1], 2: 'no', 3: [4, 7, 'a'], 40: [3, '', 1], 5: [5, 'ok', 5] } } });
    const a = w.device('a');
    await a.refresh();
    await a.open(['2026-12']);
    expect(a.daysIn('2026-12')).toEqual([{ day: '2026-12-03', mood: 4, words: '' }, { day: '2026-12-05', mood: 5, words: 'ok' }]);
  });

  it('keeps words short enough, without cutting an emoji in two', () => {
    const a = world().device('a');
    a.set('2026-12-27', { mood: 4, words: '🌻'.repeat(MOST_WORDS + 5) });
    expect(a.get('2026-12-27').words).toBe('🌻'.repeat(MOST_WORDS));
  });
});

it('merge() keeps the later change to each day', () => {
  expect(merge({ 1: [5, '', 10], 2: [1, '', 5] }, { 1: [2, '', 9], 2: [3, '', 6], 3: [4, '', 1] })).toEqual({ 1: [5, '', 10], 2: [3, '', 6], 3: [4, '', 1] });
});
