import { describe, expect, it, vi } from 'vitest';
import { makeEditor } from './history.js';

describe('the way back', () => {
  it('goes back and forth, and says where it was', () => {
    const e = makeEditor({ n: 0 });
    e.change({ n: 1 }, { at: { tab: 'layout' } });
    e.change((p) => ({ n: p.n + 1 }), { at: { tab: 'words' } });
    expect(e.undo()).toEqual({ tab: 'words' });
    expect(e.project.n).toBe(1);
    expect([e.undo(), e.undo(), e.project.n]).toEqual([{ tab: 'layout' }, null, 0]);
    expect([e.redo(), e.project.n, e.canRedo]).toEqual([{ tab: 'layout' }, 1, true]);
    e.change({ n: 9 });
    expect(e.canRedo).toBe(false);
  });
  it('takes what belongs together as one step', () => {
    vi.useFakeTimers();
    const e = makeEditor({ n: 0 });
    for (let n = 1; n < 4; n++) e.change({ n }, { merge: 'typing' });
    vi.advanceTimersByTime(2000);
    e.change({ n: 4 }, { merge: 'typing' });
    e.change({ n: 5 }, { merge: 'other' });
    e.undo();
    expect(e.project.n).toBe(4);
    e.undo();
    expect(e.project.n).toBe(3);
    e.undo();
    expect([e.project.n, e.canUndo]).toEqual([0, false]);
    vi.useRealTimers();
  });
  it('takes the same project for no change', () => {
    const e = makeEditor({ n: 0 });
    const told = vi.fn();
    e.onChange(told);
    e.change((p) => p);
    expect(told).not.toHaveBeenCalled();
  });
});
