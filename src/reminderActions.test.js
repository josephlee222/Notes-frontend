// Snooze and Done on this device: from the bar in a note, and from a notification without a connection.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { edit } from './noteFields';

const notes = new Map();
vi.mock('./db', () => ({
  getNote: async (id) => notes.get(id),
  changeNotes: async (ids, fn) => ids.map((id) => ((next) => (next && notes.set(id, next), notes.get(id)))(fn(notes.get(id)))),
}));
vi.mock('./sync', () => ({ emitNotesChanged: () => {}, scheduleSync: () => {} }));
let screen; // the tags of what this device shows
vi.stubGlobal('navigator', {
  serviceWorker: { getRegistration: async () => ({ getNotifications: async ({ tag }) => screen.filter((t) => t === tag).map(() => ({ close: () => (screen = screen.filter((t) => t !== tag)) })) }) },
});
const { firstTime } = await import('./push');
const { closeReminder, finishReminder, isOccurrence, onFinished, pressed, snoozeReminder } = await import('./reminderActions');

const HOUR = 3600e3;
const DAILY = 'FREQ=DAILY;DTSTART=20261201T090000;TZID=UTC';
const P = Date.parse('2026-12-28T09:00:00Z');
const NEXT = Date.parse('2026-12-29T09:00:00Z');
const iso = (ms) => new Date(ms).toISOString();
const put = (fields) => {
  const n = { id: 'a', title: 'Pill', content: 'take it', tags: [], updated_at: '2026-12-01T00:00:00Z', reminder_at: iso(P), reminder_repeat: null, reminder_sent: true, permission: 'owner', ...fields };
  notes.set(n.id, n);
  return n;
};
const now = () => notes.get('a');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: P + 5000 });
  notes.clear();
  screen = ['reminder-a', 'reminder-b'];
});

describe('whether a reminder is still the one that rang', () => {
  it.each([
    ['as it was', {}, true],
    ['written another way', { reminder_at: '2026-12-28T09:00:00.000000Z' }, true],
    ['removed', { reminder_at: null }, false],
    ['moved', { reminder_at: iso(P + HOUR) }, false],
    ['in Trash', { deleted: true }, false],
    ['repeats and went on', { reminder_at: iso(NEXT), reminder_repeat: DAILY }, true],
    ['repeats and went on more than once', { reminder_at: iso(NEXT + 72 * HOUR), reminder_repeat: DAILY }, true],
    ['repeats and is snoozed', { reminder_at: iso(P + HOUR), reminder_repeat: DAILY }, false],
    ['repeats, on a device that was off for days', { reminder_at: iso(P - 72 * HOUR), reminder_repeat: DAILY }, true],
    ['repeats and was put back to before a time of its own', { reminder_at: iso(P - HOUR), reminder_repeat: DAILY.replace('T09', 'T08') }, false],
    ['repeats by a rule this app does not know', { reminder_at: iso(NEXT), reminder_repeat: 'FREQ=HOURLY' }, false],
  ])('%s', async (_, fields, yes) => expect(await isOccurrence(put(fields), P)).toBe(yes));
  it('and not without a note or a time', async () => {
    expect(await isOccurrence(undefined, P)).toBe(false);
    expect(await isOccurrence(put({ reminder_at: null }), NaN)).toBe(false);
  });
});

describe('snooze', () => {
  it('moves the reminder, takes its notification away, and can be undone without ringing again', async () => {
    const { count, undo } = await snoozeReminder(put({}), new Date(P + HOUR));
    expect(count).toBe(1);
    expect(now()).toMatchObject({ reminder_at: iso(P + HOUR), reminder_sent: false, dirty: true, base_settings: { reminder_at: iso(P) } });
    await vi.waitFor(() => expect(screen).toEqual(['reminder-b']));
    await undo();
    expect(now()).toMatchObject({ reminder_at: iso(P), reminder_sent: true });
  });

  it('keeps the rule of one that repeats', async () => {
    const note = put({ reminder_at: iso(NEXT), reminder_repeat: DAILY, reminder_sent: false });
    const { undo } = await snoozeReminder(note, P + HOUR);
    expect(now()).toMatchObject({ reminder_at: iso(P + HOUR), reminder_repeat: DAILY });
    await undo();
    expect(now()).toMatchObject({ reminder_at: iso(NEXT), reminder_repeat: DAILY });
  });

  it('works when the reminder went on just as it was pressed, not when it was moved', async () => {
    const note = put({ reminder_repeat: DAILY });
    put({ reminder_repeat: DAILY, reminder_at: iso(NEXT) });
    expect((await snoozeReminder(note, P + HOUR)).count).toBe(1);
    expect((await snoozeReminder(note, P + 2 * HOUR)).count).toBe(0);
    expect(now().reminder_at).toBe(iso(P + HOUR));
  });
});

describe('done', () => {
  it('clears one that does not repeat, and undo puts it back as it was', async () => {
    const { count, undo } = await finishReminder(put({}));
    expect(count).toBe(1);
    expect(now()).toMatchObject({ reminder_at: null, dirty: true });
    await undo();
    expect(now()).toMatchObject({ reminder_at: iso(P), reminder_sent: true });
  });

  it('leaves one that repeats alone, and takes its notification away', async () => {
    const note = put({ reminder_at: iso(NEXT), reminder_repeat: DAILY });
    expect((await finishReminder(note)).count).toBe(0);
    expect(now()).toBe(note);
    await vi.waitFor(() => expect(screen).toEqual(['reminder-b']));
  });

  it('gives one that repeats its next time when nobody has rung for it yet, so that nobody does', async () => {
    const note = put({ reminder_repeat: DAILY, reminder_sent: false });
    expect((await finishReminder(note)).count).toBe(0);
    expect(now()).toMatchObject({ reminder_at: iso(NEXT), reminder_repeat: DAILY, dirty: true });
    expect(await firstTime(note, P)).toBe(false); // (for checkLocalReminders, and the service worker)
    expect(await firstTime(note, NEXT)).toBe(true);
  });
});

describe('a button that the service worker hands over', () => {
  it('is done once, also with two windows open', async () => {
    put({ reminder_at: iso(NEXT), reminder_repeat: DAILY });
    const press = { note: 'a', at: P, action: 'snooze' };
    expect((await Promise.all([pressed(press), pressed(press)])).sort()).toEqual([false, true]);
    expect(Date.parse(now().reminder_at)).toBeGreaterThan(Date.now() + HOUR - 5000);
    expect(now().reminder_repeat).toBe(DAILY);
  });
  it('clears a reminder that does not repeat', async () => {
    put({});
    expect(await pressed({ note: 'a', at: P, action: 'done' })).toBe(true);
    expect(now().reminder_at).toBe(null);
  });
  it('leaves one that repeats as it is, and tells the open note that it is done with', async () => {
    const told = [];
    const stop = onFinished((...args) => told.push(args));
    const note = put({ reminder_at: iso(NEXT), reminder_repeat: DAILY });
    expect(await pressed({ note: 'a', at: P, action: 'done' })).toBe(true);
    stop();
    expect([now(), told]).toEqual([note, [['a', P]]]);
  });
  it('is left when this window hears of it too late', async () => {
    const note = put({ reminder_at: iso(NEXT), reminder_repeat: DAILY });
    expect(await pressed({ note: 'a', at: P, action: 'snooze', by: Date.now() - 1 })).toBe(false);
    expect(now()).toBe(note);
    expect(await pressed({ note: 'a', at: P, action: 'snooze', by: Date.now() })).toBe(true);
  });
  it('is refused for a note that is not here, or a reminder that was moved', async () => {
    expect(await pressed({ note: 'a', at: P, action: 'done' })).toBe(false);
    const note = edit(put({}), { reminder_at: iso(P + 5 * HOUR) });
    notes.set('a', note);
    expect(await pressed({ note: 'a', at: P, action: 'snooze' })).toBe(false);
    expect(await pressed({ note: 'a', at: P, action: 'done' })).toBe(false);
    expect(now()).toBe(note);
  });
});

afterAll(() => void vi.useRealTimers());

it('a browser without notifications has nothing to close', async () => {
  vi.stubGlobal('navigator', {});
  await closeReminder('a');
});
