import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildGraph, shapeOf, simulation } from './graph';
import { collectTasks } from './tasks';

vi.mock('./lockedText', () => ({ isLocked: (n) => !!(n.locked || n.encrypted) }));
const signOut = vi.hoisted(() => ({}));
vi.mock('./session', () => ({ onSignOut: (_, forget) => (signOut.forget = forget) }));
vi.mock('./notes', () => ({}));

const note = (title, more) => ({ id: `id ${title}`, title, content: '', tags: [], created_at: '1', updated_at: '2', ...more });

// An app from before notes were encrypted locked them by a mark alone: their text is still there to be read.
describe('a note that was locked the old way', () => {
  const secret = note('Secret', { locked: true, content: '- [ ] buy a ring\n[[Shop]]' });
  it('has no title and no links in the graph', () => {
    const { nodes, edges } = buildGraph([secret, note('Shop', { content: '[[Secret]]' })]);
    expect(nodes.map((n) => n.title)).toEqual(['Locked note', 'Shop']);
    expect(edges).toEqual([]);
  });
  it('has no tasks in the list', () => expect(collectTasks([secret])).toEqual([]));
});

describe('the layout', () => {
  beforeEach(() => signOut.forget());
  const notes = [note('Garden', { content: '[[Shed]] [[Pond]]' }), note('Shed'), note('Pond'), note('Letter', { content: '[[Stamps]]' }), note('Stamps')];
  const layout = (list) => {
    const { nodes, edges } = buildGraph(list);
    const sim = simulation(nodes, edges);
    return { ...sim, at: (title) => sim.pts[sim.index.get(`id ${title}`)] };
  };
  const settle = (sim) => {
    let steps = 0;
    while (sim.step()) steps++;
    return steps;
  };
  const places = (sim) => Object.fromEntries(sim.pts.map((p) => [p.id, [p.x, p.y]]));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  it('is for the same map whatever was edited last', () => {
    const edited = [...notes].reverse().map((n) => ({ ...n, updated_at: '3', color: 'red' }));
    expect(shapeOf(buildGraph(edited))).toBe(shapeOf(buildGraph(notes)));
    expect(shapeOf(buildGraph(notes.slice(1)))).not.toBe(shapeOf(buildGraph(notes)));
  });
  it('has nothing left to do for a map it has laid out', () => {
    const first = layout(notes);
    expect(settle(first)).toBeGreaterThan(100);
    settle(layout([])); // (what is drawn while the notes are read from the device)
    const again = layout([...notes].reverse());
    expect(settle(again)).toBe(0);
    expect(places(again)).toEqual(places(first));
  });
  it('goes on where it was, when it was left half way', () => {
    const first = layout(notes);
    for (let i = 0; i < 50; i++) first.step();
    const again = layout(notes);
    expect(places(again)).toEqual(places(first));
    const rest = settle(again);
    expect(rest).toBeGreaterThan(100);
    expect(rest).toBeLessThan(160);
  });
  it('puts a new note beside one it is linked with, and leaves the others about where they were', () => {
    const first = layout(notes);
    settle(first);
    const next = layout([note('Bench', { content: '[[Garden]]' }), ...notes]);
    expect(distance(next.at('Bench'), next.at('Garden'))).toBeCloseTo(60);
    const steps = settle(next);
    expect(steps).toBeGreaterThan(50);
    expect(steps).toBeLessThan(170);
    const garden = distance(next.at('Garden'), first.at('Garden'));
    expect(garden).toBeLessThan(distance(first.at('Garden'), first.at('Letter')));
  });
  it('is forgotten at sign-out', () => {
    settle(layout(notes));
    signOut.forget();
    expect(settle(layout(notes))).toBeGreaterThan(100);
  });
});
