import { describe, expect, it } from 'vitest';
import { SERVER_METHODS } from './custom/bridge';
import { FILTERS, groupCalls, methodWord, outcomeWord, weekSummary, when, hookStatus } from './activity';

const now = new Date(2026, 11, 26, 12, 0);
const at = (h, m, day = 26) => new Date(2026, 11, day, h, m).toISOString();
const call = (over) => ({ at: at(11, 0), user: 'ana', method: 'notes.list', kind: 'read', outcome: 'ok', version: '1.0.0', ...over });

describe('module activity', () => {
  it('folds runs of the same call and splits by day', () => {
    const days = groupCalls(
      [
        call({ at: at(11, 4) }),
        call({ at: at(11, 2) }),
        call({ at: at(11, 1) }),
        call({ at: at(11, 0), user: 'ben' }),
        call({ at: at(10, 0), user: 'ben' }), // more than five minutes earlier
        call({ at: at(23, 0, 25) }),
        call({ at: at(9, 0, 20) }),
      ],
      now,
    );
    expect(days.map((d) => d.rows.length)).toEqual([3, 1, 1]);
    expect(days[0].day).toBe('Today');
    expect(days[1].day).toBe('Yesterday');
    expect(days[2].day).toMatch(/20/);
    expect(days[0].rows[0]).toMatchObject({ times: 3, user: 'ana' });
    expect(when(days[0].rows[0])).toMatch(/ to /);
    expect(when(days[0].rows[1])).not.toMatch(/ to /);
  });

  it('folds a run that other calls interrupt', () => {
    const days = groupCalls([call({ at: at(11, 4) }), call({ at: at(11, 3), method: 'notes.get' }), call({ at: at(11, 2) }), call({ at: at(11, 1), method: 'notes.get' })], now);
    expect(days[0].rows.map((r) => [r.method, r.times])).toEqual([['notes.list', 2], ['notes.get', 2]]);
  });

  it('keeps different outcomes and versions apart', () => {
    const days = groupCalls([call(), call({ outcome: 'denied' }), call({ version: '1.1.0' })], now);
    expect(days[0].rows).toHaveLength(3);
  });

  it('sums the week by method, with problems', () => {
    const s = weekSummary([
      { method: 'notes.list', outcome: 'ok', count: 10 },
      { method: 'notes.list', outcome: 'limited', count: 2 },
      { method: 'notes.update', outcome: 'ok', count: 3 },
      { method: 'notes.update', outcome: 'conflict', count: 1 },
    ]);
    expect(s).toMatchObject({ total: 16, writes: 3, problems: 3 });
    expect(s.methods.map((m) => [m.method, m.count, m.problems])).toEqual([['notes.list', 12, 2], ['notes.update', 4, 1]]);
    expect(weekSummary()).toMatchObject({ total: 0, methods: [] });
  });

  it('filters and words', () => {
    expect(FILTERS.changes(call({ kind: 'write' }))).toBe(true);
    expect(FILTERS.changes(call({ kind: 'write', outcome: 'conflict' }))).toBe(false);
    expect(FILTERS.problems(call({ outcome: 'error' }))).toBe(true);
    expect(methodWord('notes.update')).toBe('Changed a note');
    expect(methodWord('files.get')).toBe('files.get'); // a newer server's method
    expect(methodWord('constructor')).toBe('constructor'); // not something every object has
    expect(outcomeWord('error', 'webhook')).toMatch(/given up/);
    expect(outcomeWord('ok')).toBe('');
    expect(outcomeWord('denied')).toMatch(/permission/);
  });

  it('has words for all that a module can ask for', () => {
    const all = [...Object.keys(SERVER_METHODS), 'uploads.add', 'packages.offer', 'packages.ask', 'gallery.share', 'gallery.report', 'webhook'];
    expect(all.filter((method) => methodWord(method) === method)).toEqual([]);
  });

  it('has no problem with a save that another device was faster with', () => {
    expect(FILTERS.problems(call({ method: 'storage.set', outcome: 'conflict' }))).toBe(false);
    expect(outcomeWord('conflict', 'storage.set')).toMatch(/Another device/);
    expect(outcomeWord('conflict', 'notes.update')).toMatch(/note had changed/);
    expect(weekSummary([{ method: 'storage.set', outcome: 'conflict', count: 4 }])).toMatchObject({ total: 4, writes: 0, problems: 0 });
  });

  it('counts only changes to notes as changes', () => {
    const w = weekSummary([
      { method: 'storage.set', outcome: 'ok', count: 5 },
      { method: 'notes.update', outcome: 'ok', count: 2 },
      { method: 'webhook', outcome: 'error', count: 1 },
    ]);
    expect(w).toMatchObject({ total: 8, writes: 2, problems: 1 });
  });

  it('says how a webhook is doing', () => {
    const at = '2026-12-26T03:58:00Z';
    expect(hookStatus({ waiting: 0 })).toEqual({ ok: null, text: 'Nothing sent yet', note: '' });
    expect(hookStatus({ last_ok_at: at, waiting: 1 })).toMatchObject({ ok: true, text: 'Working', note: expect.stringMatching(/^Last received .*\. 1 message waiting$/) });
    expect(hookStatus({ last_ok_at: at, last_error: 'Answered with status 500', last_error_at: at, waiting: 3 })).toMatchObject({ ok: false, text: 'Answered with status 500', note: expect.stringMatching(/3 messages waiting/) });
  });
});
