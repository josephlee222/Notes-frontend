import { describe, expect, it } from 'vitest';
import { between, pick, random } from './random.js';
import { createStore, merge, MOST_WORDS } from './store.js';

/** A server for one person, and devices that use it. Time only goes on when tick() says so. */
function world() {
  const kept = new Map();
  let now = 1_000_000;
  let stamp = 0;
  const later = [];
  const server = { gone: null, fail: null, calls: [], before: null, after: null };
  const storage = (name) => {
    const call = async (method, key, run) => {
      if (server.gone === name) return new Promise(() => {}); // (its page was left: nothing it asks for gets here)
      server.calls.push(`${name} ${method}${key ? ` ${key}` : ''}`);
      await server.before?.(method, key);
      if (server.fail) throw Object.assign(new Error('no'), { code: server.fail });
      const answer = run();
      await server.after?.(method, key);
      return answer;
    };
    return {
      list: (prefix = '') => call('list', prefix, () => ({ items: [...kept].filter(([k]) => k.startsWith(prefix)).map(([key, v]) => ({ key, updated_at: v.at })) })),
      get: (key, fallback) => call('get', key, () => (kept.has(key) ? structuredClone(kept.get(key).value) : fallback)),
      set: (key, value) => call('set', key, () => (kept.set(key, { value: structuredClone(value), at: `s${++stamp}` }), { updated_at: `s${stamp}` })),
      delete: (key) => call('delete', key, () => kept.delete(key)),
    };
  };
  const settle = async () => {
    for (let i = 0; i < 40; i++) await Promise.resolve();
  };
  return {
    kept,
    server,
    later: (fn, ms) => later.push({ fn, at: now + ms }),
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

  it('leaves out a day that its month doesn’t have', async () => {
    const w = world();
    w.kept.set('m:2026-11', { value: { v: 1, since: 1, d: { 30: [4, '', 5, 5], 31: [5, 'Who knows', 5, 5] } }, at: 's0' });
    const a = w.device('a');
    await a.refresh('2026-11');
    expect(a.daysIn('2026-11').map((d) => d.day)).toEqual(['2026-11-30']);
    a.set('2026-11-29', { mood: 2 });
    await w.tick();
    expect(Object.keys(w.kept.get('m:2026-11').value.d)).toEqual(['29', '30', '31']); // (it stays as it was)
  });

  it('sends words soon after they are typed, many letters at a time', async () => {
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
    expect(w.server.calls.filter((c) => c.includes('set m:'))).toHaveLength(2);
    expect(w.kept.get('m:2026-12').value.d['27'][1]).toBe('A walk');
    expect(a.pending).toBe(false);
    // Someone who writes on without a pause doesn't have to stop for it.
    let words = '';
    for (let i = 0; i < 60; i++) {
      a.set('2026-12-27', { words: (words += 'x') }, { soon: 600 });
      await w.tick(100);
    }
    expect(w.kept.get('m:2026-12').value.d['27'][1].length).toBeGreaterThan(50);
    expect(w.server.calls.filter((c) => c.includes('set m:')).length).toBeLessThan(15);
    expect(w.kept.size).toBe(1); // (what was noted down on the way is gone again)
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

  it('changes only what was changed here, when another device wrote in that day meanwhile', async () => {
    const w = world();
    const [a, b] = [w.device('a'), w.device('b')];
    for (const s of [a, b]) await s.refresh('2026-12');
    a.set('2026-12-27', { mood: 2 });
    a.set('2026-12-27', { words: 'A long text' });
    await w.tick(60_000);
    expect(b.get('2026-12-27')).toBe(null); // (it hasn't looked since)
    b.set('2026-12-27', { mood: 5 });
    await w.tick(1000);
    expect(b.get('2026-12-27')).toEqual({ mood: 5, words: 'A long text' });
    await w.tick(60_000);
    a.set('2026-12-27', { words: 'A longer text' });
    await w.tick(1000);
    expect(w.kept.get('m:2026-12').value.d['27'].slice(0, 2)).toEqual([5, 'A longer text']);
  });

  it('brings words written without a connection together with what another device did meanwhile', async () => {
    const w = world();
    const [a, b] = [w.device('a'), w.device('b')];
    for (const s of [a, b]) await s.refresh('2026-12');
    w.server.fail = 'network';
    a.set('2026-12-27', { mood: 2 });
    a.set('2026-12-27', { words: 'Written on the train' });
    a.set('2026-12-26', { mood: 3, words: 'Old words' });
    await w.tick(20_000);
    w.server.fail = null;
    b.set('2026-12-27', { mood: 5 });
    b.set('2026-12-26', { words: 'New words' });
    b.set('2026-12-26', { mood: 4 });
    await w.tick(1000);
    // (As when the connection is back: both at once.)
    await Promise.all([a.flush(), a.refresh()]);
    await w.tick(60_000);
    await b.refresh();
    for (const s of [a, b]) expect([s.get('2026-12-26'), s.get('2026-12-27')]).toEqual([{ mood: 4, words: 'New words' }, { mood: 5, words: 'Written on the train' }]);
    expect([w.kept.size, a.pending, b.pending, a.problem]).toEqual([1, false, false, null]);
  });

  it('sends a day again that another device wrote over', async () => {
    const w = world();
    const [a, b] = [w.device('a'), w.device('b')];
    for (const s of [a, b]) await s.refresh();
    await Promise.all([a.open(['2026-12']), b.open(['2026-12'])]);
    a.set('2026-12-26', { mood: 2 });
    b.set('2026-12-27', { mood: 5 }); // (at the same moment: neither has read what the other did)
    await w.tick(1000);
    await a.refresh();
    await b.refresh();
    await w.tick(1000);
    expect(Object.keys(w.kept.get('m:2026-12').value.d)).toEqual(['26', '27']);
  });

  it('keeps a tap although the page is left at once', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh('2026-12');
    a.set('2026-12-26', { mood: 2 });
    await w.tick(60_000);
    w.server.before = (method) => method === 'get' && (w.server.gone = 'a'); // (before the month was read again)
    a.set('2026-12-27', { mood: 5 });
    await w.tick(1000);
    expect([...w.kept.keys()]).toEqual(['m:2026-12', 'n:2026-12-27']);
    w.server.before = null;
    const b = w.device('b');
    await b.refresh('2026-12');
    expect(b.daysIn('2026-12').map((d) => d.mood)).toEqual([2, 5]);
    await w.tick(1000);
    expect([...w.kept.keys()]).toEqual(['m:2026-12']);
    expect(Object.keys(w.kept.get('m:2026-12').value.d)).toEqual(['26', '27']);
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

  it('keeps a change made while a month is being read', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh();
    a.set('2026-12-01', { mood: 3 });
    await w.tick(60_000);
    let once = true;
    w.server.before = (method) => {
      if (method !== 'get' || !once) return;
      once = false;
      a.set('2026-12-26', { mood: 2 });
      a.set('2026-12-27', { mood: 1 });
    };
    a.set('2026-12-27', { mood: 5 });
    await w.tick(1000);
    expect(once).toBe(false);
    expect(Object.entries(w.kept.get('m:2026-12').value.d).map(([day, [mood]]) => [day, mood])).toEqual([['1', 3], ['26', 2], ['27', 1]]);
    expect([a.pending, a.get('2026-12-26').mood, a.get('2026-12-27').mood]).toEqual([false, 2, 1]);
  });

  it('keeps a change made while it looks what another device did', async () => {
    const w = world();
    const [a, b] = [w.device('a'), w.device('b')];
    for (const s of [a, b]) await s.refresh('2026-12');
    a.set('2026-12-25', { mood: 3 });
    await w.tick(60_000);
    let once = true;
    w.server.before = (method) => {
      if (method !== 'get' || !once) return;
      once = false;
      b.set('2026-12-27', { mood: 1 });
    };
    await b.refresh();
    await w.tick(1000);
    expect([once, b.get('2026-12-25')?.mood, b.get('2026-12-27')?.mood]).toEqual([false, 3, 1]);
    expect(Object.keys(w.kept.get('m:2026-12').value.d)).toEqual(['25', '27']);
  });

  it('is not misled by a list from before something was saved', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh();
    let answer;
    w.server.after = (method) => method === 'list' && new Promise((go) => (answer = go));
    const looking = a.refresh();
    await w.tick();
    a.set('2026-12-27', { mood: 4 });
    await w.tick(1000);
    expect([w.kept.size, a.pending]).toEqual([1, false]);
    answer();
    await looking;
    expect(a.get('2026-12-27')?.mood).toBe(4);
  });

  it('asks for the first month together with the list', async () => {
    const w = world();
    const a = w.device('a');
    await a.refresh('2026-12');
    a.set('2026-12-27', { mood: 4 });
    await w.tick(1000);
    const b = w.device('b');
    w.server.calls = [];
    const looking = b.refresh('2026-12');
    expect(w.server.calls).toEqual(['b get m:2026-12', 'b list']);
    await looking;
    expect([w.server.calls.length, b.get('2026-12-27').mood]).toEqual([2, 4]);
    // That copy may be older than what the list says, so it is read again before it is written over.
    b.set('2026-12-26', { mood: 1 });
    await w.tick(1000);
    expect(w.server.calls.slice(2)).toEqual(['b set n:2026-12-26', 'b get m:2026-12', 'b set m:2026-12', 'b delete n:2026-12-26']);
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
    // Also when the next tap is the first to hear of it.
    a.set('2026-12-27', { mood: 4 });
    await w.tick(60_000);
    w.kept.clear();
    a.set('2026-12-26', { mood: 2 });
    await w.tick(1000);
    expect(Object.keys(w.kept.get('m:2026-12').value.d)).toEqual(['26']);
    // And when another device planted something since.
    const b = w.device('b');
    await b.refresh('2026-12');
    await w.tick(90_000);
    w.kept.clear();
    await b.refresh();
    b.set('2026-12-05', { mood: 5 });
    await w.tick(1000);
    await a.refresh();
    a.set('2026-12-06', { mood: 1 });
    await w.tick(1000);
    expect(Object.keys(w.kept.get('m:2026-12').value.d)).toEqual(['5', '6']);
  });

  it('leaves out what it cannot read', async () => {
    const w = world();
    w.kept.set('m:2026-12', { at: 's0', value: { v: 1, d: { 1: [9, 'x', 1], 2: 'no', 4: ['great', '', 1], 3: [4, 7, 'a'], 40: [3, '', 1], 5: [5, 'ok', 5] } } });
    const a = w.device('a');
    await a.refresh();
    await a.open(['2026-12']);
    expect(a.daysIn('2026-12')).toEqual([{ day: '2026-12-03', mood: 4, words: '' }, { day: '2026-12-05', mood: 5, words: 'ok' }]);
    // A mood of a newer version isn't shown, but it isn't lost either.
    a.set('2026-12-06', { mood: 3 });
    await w.tick(1000);
    expect(w.kept.get('m:2026-12').value.d['1']).toEqual([9, 'x', 1, 1]);
  });

  it('keeps words short enough, without cutting an emoji in two', () => {
    const a = world().device('a');
    a.set('2026-12-27', { mood: 4, words: '🌻'.repeat(MOST_WORDS + 5) });
    expect(a.get('2026-12-27').words).toBe('🌻'.repeat(MOST_WORDS));
  });
});

it('merge() keeps the later mood and the later words of each day, in whatever order the copies come', () => {
  const a = { 1: [5, 'a', 10, 10], 2: [1, 'a', 5, 9] };
  const b = { 1: [2, 'b', 9, 9], 2: [3, 'b', 6, 6], 3: [4, '', 1, 1] };
  const both = { 1: [5, 'a', 10, 10], 2: [3, 'a', 6, 9], 3: [4, '', 1, 1] };
  expect([merge(a, b), merge(b, a), merge(merge(a, b), a), merge(merge(a, b), b)]).toEqual([both, both, both, both]);
});

it('three devices end up with the same garden, whatever happens on the way', async () => {
  for (let seed = 0; seed < Number(process.env.RUNS || 150); seed++) {
    const r = random(`devices ${seed}`);
    const w = world();
    const slow = () => new Promise((go) => w.later(go, between(r, 5, 900)));
    w.server.before = async () => {
      await slow();
      if (r() < 0.12) throw Object.assign(new Error('lost'), { code: 'network' }); // (before it got there, or...)
    };
    w.server.after = async () => {
      await slow();
      if (r() < 0.08) throw Object.assign(new Error('no answer'), { code: 'timeout' }); // (...after)
    };
    const devices = ['a', 'b', 'c'].map((name) => ({ store: w.device(name), off: false }));
    const look = ({ store }) => store.refresh('2026-12').catch(() => {});
    devices.forEach(look);
    await w.tick(4000);
    const last = {}; // day -> what was said of it last, on whatever device
    for (let i = 0; i < 40; i++) {
      const device = pick(r, devices);
      const day = `2026-12-0${1 + Math.floor(r() * 4)}`;
      const does = r();
      if (does < 0.3) look(device);
      else if (device.store.ready('2026-12')) {
        const now = device.store.get(day);
        const change = does < 0.75 || !now ? { mood: 1 + Math.floor(r() * 5) } : does < 0.95 ? { words: `words ${i}` } : { mood: 0, words: '' };
        device.store.set(day, change, { soon: change.words ? 600 : 0 });
        last[day] = { mood: 0, words: '', ...last[day], ...change };
      }
      await w.tick(between(r, 1, r() < 0.5 ? 400 : 9000));
    }
    // The connection is good again, and each is opened once more.
    w.server.before = w.server.after = null;
    await w.tick(40_000);
    for (const device of [...devices, ...devices]) {
      await look(device);
      await w.tick(1000);
    }
    const want = Object.entries(last).filter(([, d]) => d.mood).map(([day, d]) => ({ day, ...d })).sort((x, y) => (x.day < y.day ? -1 : 1));
    for (const { store } of devices) expect([seed, store.pending, store.daysIn('2026-12')]).toEqual([seed, false, want]);
    expect([...w.kept.keys()]).toEqual(want.length || w.kept.size ? ['m:2026-12'] : []);
  }
});
