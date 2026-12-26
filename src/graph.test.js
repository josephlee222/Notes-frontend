import { describe, expect, it, vi } from 'vitest';
import { buildGraph } from './graph';
import { collectTasks } from './tasks';

vi.mock('./lockedText', () => ({ isLocked: (n) => !!(n.locked || n.encrypted) }));
vi.mock('./session', () => ({ onSignOut: () => {} }));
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
