import { describe, expect, it, vi } from 'vitest';
import { movesFor, planMove, usesAfter } from './labelUses';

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
const plan = (from, to, u) => planMove({ notes, uses: u, from, to });

describe('who sees more notes once a label is called something else', () => {
  it('nobody, when it is just renamed', () => {
    expect(plan('Work', 'Job', uses(['Work', 'Alpha'], [['work']]))).toMatchObject({
      notebooks: [{ label: 'Work' }],
      shows: { stay: 0, along: 0 },
      apps: [{ name: 'App 0', limited: true, stay: 0, along: 0 }],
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
      { name: 'App 0', limited: true, stay: 0, along: 3 },
      { name: 'App 2', limited: false, stay: 2, along: 2 },
    ]);
  });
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
    expect(move(both, { merging: true, notebooks: false, apps: false })).toEqual([{ from: 'Work', to: null, notebooks: true, recursive: true }]);
    expect(move(both, { merging: true, notebooks: false, apps: true })).toEqual([
      { from: 'Work', to: null, notebooks: true, recursive: true },
      { from: 'Work', to: 'Alpha', notebooks: false, apps: true },
    ]);
    expect(move(both, { merging: true, notebooks: true, apps: false })).toEqual([{ from: 'Work', to: 'Alpha', notebooks: true, apps: false }]);
    expect(move(uses(['Alpha']), { merging: true })).toEqual([]);
  });

  it('is what it then says of them', () => {
    const now = uses(['Work', 'work/Clients', 'Alpha'], [['Work', 'Open']]);
    const labels = (u) => [u.notebooks.map((n) => n.label), u.apps[0].labels];
    expect(labels(usesAfter(now, { from: 'Work', to: 'Job', notebooks: true, apps: true }))).toEqual([['Job', 'Job/Clients', 'Alpha'], ['Job', 'Open']]);
    expect(labels(usesAfter(now, { from: 'work', to: null, notebooks: true, apps: true }))).toEqual([['work/Clients', 'Alpha'], ['Work', 'Open']]);
    expect(labels(usesAfter(now, { from: 'Work', to: null, notebooks: true, recursive: true }))).toEqual([['Alpha'], ['Work', 'Open']]);
    expect(labels(usesAfter(now, { from: 'Work', to: 'Job', apps: true }))).toEqual([['Work', 'work/Clients', 'Alpha'], ['Job', 'Open']]);
  });
});
