import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Api } from './api';
import { followUses, movesFor, planMove, usesAfter } from './labelUses';
import { isUnder } from './notes';

vi.mock('./api', () => ({ Api: {} }));
vi.mock('./labelMoves', () => ({ waiting: () => [] }));
vi.mock('./lockedText', () => ({ isLocked: (n) => !!(n.locked || n.encrypted) }));
vi.mock('./db', () => ({}));
vi.mock('./sync', () => ({}));

const notes = [
  { tags: ['Work'] },
  { tags: ['Work/Clients'] },
  { tags: ['Alpha'] },
  { tags: ['alpha/Old', 'Work'] },
  { tags: ['Alpha'], archived: true },
  { tags: ['Alpha'], locked: true },
  { tags: ['Alpha'], permission: 'edit' },
  { tags: ['Open/Air'] },
];
const book = (...labels) => labels.map((label) => ({ label }));
const uses = (notebooks, apps = []) => ({ notebooks: book(...notebooks), apps: apps.map((labels, i) => ({ name: `App ${i}`, labels })) });
const has = (from) => (label) => notes.some((n) => n.tags.some((l) => !isUnder(l, from) && isUnder(l, label)));
const plan = (from, to, u) => planMove({ notes, uses: u, from, to, has: has(from) });

describe('who sees more notes once a label is called something else', () => {
  it('nobody, when it is just renamed', () => {
    expect(plan('Work', 'Job', uses(['Work', 'Alpha'], [['work']]))).toMatchObject({
      notebooks: [{ label: 'Work' }],
      shows: { stay: 0, along: 0 },
      apps: [{ name: 'App 0', limited: true, joins: false, stay: 0, along: 0 }],
    });
    expect(plan('Work', 'Job', null)).toEqual({ notebooks: [], shows: { stay: 0, along: 0 }, apps: [] });
  });

  it('the public, when its notebook comes to show those of the label it joins', () => {
    // One note: the others are archived, locked, someone else's, or public already.
    expect(plan('Work', 'Alpha', uses(['Work'])).shows).toEqual({ stay: 0, along: 1 });
    expect(plan('Work', 'Alpha', uses(['Work/Clients'])).shows).toEqual({ stay: 0, along: 0 }); // Alpha has no Clients
  });

  it('the public, when it goes under a label that is published', () => {
    expect(plan('Work', 'Open/Work', uses(['Open'])).shows).toEqual({ stay: 3, along: 3 });
    expect(plan('Work', 'Alpha', uses(['alpha'])).shows).toEqual({ stay: 2, along: 2 }); // one was public before
  });

  it('nobody new, when both are published', () => {
    expect(plan('Work', 'Alpha', uses(['Work', 'Alpha'])).shows).toEqual({ stay: 0, along: 0 });
  });

  it('AI apps, archived and shared notes included', () => {
    expect(plan('Work', 'Alpha', uses([], [['Work'], ['Open'], ['Open', 'Alpha']])).apps).toEqual([
      { name: 'App 0', limited: true, joins: true, stay: 0, along: 3 },
      { name: 'App 2', limited: false, joins: false, stay: 2, along: 2 },
    ]);
  });
});

describe('what would be of a label that was there already', () => {
  const joining = (from, to, u) => [plan(from, to, u).notebooks.filter((n) => n.joins).map((n) => n.label), plan(from, to, u).apps.filter((a) => a.joins).map((a) => a.name)];
  it('a notebook or an app limit, also when nobody sees more notes by it yet', () => {
    const private_ = [{ tags: ['Blog'] }, { tags: ['Diary'], archived: true }];
    const quiet = planMove({ notes: private_, uses: uses(['Blog'], [['Blog']]), from: 'Blog', to: 'Diary', has: (l) => l === 'Diary' });
    expect(quiet).toMatchObject({ notebooks: [{ label: 'Blog', joins: true }], shows: { stay: 0, along: 0 }, apps: [{ joins: true }] });
  });
  it('also when that one has a notebook too, and not what is nested and only gets a new name', () => {
    expect(joining('Work', 'Alpha', uses(['Work', 'Work/Clients', 'Alpha']))).toEqual([['Work'], []]);
    expect(joining('Work', 'Job', uses(['Work'], [['Work']]))).toEqual([[], []]);
  });
  it('not an app that sees that label anyway', () => expect(joining('Work', 'Alpha', uses([], [['Work', 'alpha'], ['Work', 'Open']]))).toEqual([[], ['App 1']]));
});

describe('what the server is told', () => {
  const move = (u, more) => movesFor({ from: 'Work', to: 'Alpha', plan: plan('Work', 'Alpha', u), known: !!u, merging: false, ...more });
  it('takes everything along with a new name, known or not', () => {
    expect(move(null)).toEqual([{ from: 'Work', to: 'Alpha', notebooks: true, apps: true }]);
    expect(move(uses([]))).toEqual([{ from: 'Work', to: 'Alpha', notebooks: true, apps: true }]);
  });

  it('nothing of a merge that nobody could be asked about', () => expect(move(null, { merging: true })).toEqual([]));

  it('what was answered of a merge', () => {
    const both = uses(['Work'], [['Work']]);
    expect(move(both, { merging: true, notebooks: false, apps: false })).toEqual([{ from: 'Work', to: null, notebooks: true }]);
    expect(move(both, { merging: true, notebooks: false, apps: true })).toEqual([
      { from: 'Work', to: null, notebooks: true },
      { from: 'Work', to: 'Alpha', notebooks: false, apps: true },
    ]);
    expect(move(both, { merging: true, notebooks: true, apps: false })).toEqual([{ from: 'Work', to: 'Alpha', notebooks: true, apps: false }]);
    expect(move(uses(['Alpha']), { merging: true })).toEqual([]);
    // Of labels nested in it, the ones that only get a new name keep their notebook.
    expect(move(uses(['Work', 'Work/Clients']), { merging: true, notebooks: false })).toEqual([
      { from: 'Work', to: null, notebooks: true },
      { from: 'Work', to: 'Alpha', notebooks: true, apps: false },
    ]);
  });

  it('is what it then says of them', () => {
    const now = uses(['Work', 'work/Clients', 'Alpha'], [['Work', 'Open']]);
    const labels = (u) => [u.notebooks.map((n) => n.label), u.apps[0].labels];
    expect(labels(usesAfter(now, { from: 'Work', to: 'Job', notebooks: true, apps: true }))).toEqual([['Job', 'Job/Clients', 'Alpha'], ['Job', 'Open']]);
    expect(labels(usesAfter(now, { from: 'work', to: null, notebooks: true, apps: true }))).toEqual([['work/Clients', 'Alpha'], ['Work', 'Open']]);
    expect(labels(usesAfter(now, { from: 'Work', to: 'Job', apps: true }))).toEqual([['Work', 'work/Clients', 'Alpha'], ['Job', 'Open']]);
  });
});

describe('what is known of the uses when a label is changed', () => {
  const now = uses(['Work']);
  let shown;
  let answers; // of the server, one after another: [ms, uses] (none: it stumbles)
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { onLine: true });
    shown = [];
    Api.labelUses = vi.fn(async () => {
      const [ms, given] = answers.shift();
      await new Promise((r) => setTimeout(r, ms));
      if (!given) throw new Error('500');
      return given;
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const start = (...list) => {
    answers = list;
    const server = followUses((u) => shown.push(u));
    server.ask();
    return server;
  };
  const after = async (ms, promise) => {
    let got = 'waits';
    promise.then((u) => (got = u));
    await vi.advanceTimersByTimeAsync(ms);
    return got;
  };

  it('waits for an answer that is on its way, for a few seconds', async () => {
    const server = start([3000, now]);
    const asked = server.now();
    expect(await after(2900, asked)).toBe('waits');
    expect(await after(200, asked)).toEqual(now);
    const slow = start([9000, now]);
    expect(await after(4100, slow.now())).toBe(undefined);
    expect(await after(0, slow.now())).toBe(undefined); // (not once more for the next change)
    expect(await after(5000, slow.now())).toBe(undefined);
    expect(await after(0, slow.now())).toEqual(now); // here it is
  });

  it('asks again when the server stumbled, and not while offline', async () => {
    const server = start([10, null], [10, null], [10, now]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await after(100, server.now())).toBe(null);
    expect(await after(100, server.now())).toEqual(now);
    expect([shown, Api.labelUses.mock.calls.length]).toEqual([[null, null, now], 3]);
    const offline = start([10, null]);
    navigator.onLine = false;
    expect(await after(100, offline.now())).toBe(null);
    expect(answers).toEqual([]);
  });

  it('follows what the server is told, and what is taken back', async () => {
    const server = start([10, now], [10, now]);
    await vi.advanceTimersByTimeAsync(100);
    const untold = server.told([{ from: 'Work', to: 'Job', notebooks: true }]);
    expect(await server.now()).toEqual(uses(['Job']));
    untold();
    expect(await server.now()).toEqual(now);
    // One that was asked before a change doesn't count after it.
    server.ask();
    server.told([]);
    expect(await after(100, server.now())).toEqual(null);
  });
});
