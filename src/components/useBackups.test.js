import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watchBackups } from './useBackups';

vi.mock('../api', () => ({ Api: {} })); // it reaches the notes store (IndexedDB)

const run = (id, status) => ({ id, status });
const status = (history) => ({ history, pending: history.find((r) => ['queued', 'running'].includes(r.status)) || null });

describe('watchBackups', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const watch = (answers) => {
    const seen = { shown: [], failed: 0, done: [] };
    const load = vi.fn(async () => {
      const a = answers.length > 1 ? answers.shift() : answers[0];
      if (a instanceof Error) throw a;
      return a;
    });
    const w = watchBackups({ load, show: (b) => seen.shown.push(b.history[0]?.status), fail: () => (seen.failed += 1), done: (r) => seen.done.push(r), every: 1000 });
    return { ...w, load, seen };
  };

  it('looks once when nothing runs', async () => {
    const w = watch([status([run(1, 'success')])]);
    await w.look();
    await vi.advanceTimersByTimeAsync(10000);
    expect(w.load).toHaveBeenCalledTimes(1);
    expect(w.seen.done).toEqual([]);
  });

  it('looks again until the backup has ended, then says so once', async () => {
    const w = watch([status([run(2, 'queued'), run(1, 'success')]), status([run(2, 'running'), run(1, 'success')]), status([run(2, 'success'), run(1, 'success')])]);
    await w.look();
    await vi.advanceTimersByTimeAsync(10000);
    expect(w.seen.shown).toEqual(['queued', 'running', 'success']);
    expect(w.seen.done).toEqual([run(2, 'success')]);
    expect(w.load).toHaveBeenCalledTimes(3);
  });

  it('keeps looking while the server restarts, and follows the next backup too', async () => {
    const w = watch([
      status([run(2, 'running')]),
      new Error('offline'),
      new Error('offline'),
      status([run(3, 'queued'), run(2, 'failed')]),
      status([run(3, 'success'), run(2, 'failed')]),
    ]);
    await w.look();
    await vi.advanceTimersByTimeAsync(10000);
    expect(w.seen.failed).toBe(2);
    expect(w.seen.done).toEqual([run(2, 'failed'), run(3, 'success')]);
  });

  it('stops when the page is left', async () => {
    const w = watch([status([run(2, 'running')])]);
    await w.look();
    w.stop();
    await vi.advanceTimersByTimeAsync(10000);
    expect(w.load).toHaveBeenCalledTimes(1);
  });
});
