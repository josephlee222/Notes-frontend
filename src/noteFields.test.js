import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carry, changedSettings, edit, editedAt, settingsOf } from './noteFields';

const at = '2026-12-01T10:00:00.000Z';
const now = '2026-12-26T10:00:00.000Z';
const note = (fields) => ({ id: 'a', title: 'T', content: 'text', tags: ['Work', 'Home'], updated_at: at, ...fields });
beforeEach(() => vi.useFakeTimers({ now: new Date(now) }));
afterEach(() => vi.useRealTimers());

describe('when a note was edited', () => {
  it.each([
    ['its text', {}, { content: 'more text' }],
    ['its title', {}, { title: 'Title' }],
    ['the text of a locked note', { encrypted: 'x' }, { encrypted: 'y' }],
    ['words that wait for the PIN of a note locked elsewhere', { encrypted: 'x' }, { unsent: { base: {}, text: {} } }],
  ])('moves with %s', (_, has, fields) => expect(edit(note(has), fields).edited_at).toBe(now));

  it.each([
    ['a pin', {}, { pinned: true }],
    ['labels', {}, { tags: ['Work'] }],
    ['a reminder', {}, { reminder_at: now }],
    ['the trash', {}, { deleted: true, deleted_at: now }],
    ['the same text again', {}, { title: 'T', content: 'text', base_content: 'text' }],
    ['a lock', {}, { title: '', content: '', locked: true, encrypted: 'x' }],
    ['a lock that is taken off', { title: '', content: '', encrypted: 'x' }, { title: 'T', content: 'text', locked: false, encrypted: null }],
    ['a new PIN', { encrypted: 'x' }, { encrypted: 'y', edited_at: at }],
    ['words that got in once the note was unlocked', { encrypted: 'x', unsent: {} }, { encrypted: 'y', unsent: undefined }],
  ])('stays with %s', (_, has, fields) => {
    const n = edit(note(has), fields);
    expect(n).toMatchObject({ edited_at: at, updated_at: now, dirty: true });
    expect(editedAt(edit(n, { color: 'red' }))).toBe(at); // and the next time
  });

  it('is never before the version it changes, whatever this device thinks the time is', () => {
    const n = edit(note({ updated_at: '2026-12-26T10:09:00.123456Z' }), { content: 'x', color: 'red' });
    expect(n).toMatchObject({ updated_at: '2026-12-26T10:09:00.124Z', edited_at: '2026-12-26T10:09:00.124Z', settings_at: '2026-12-26T10:09:00.124Z' });
  });
});

describe('what goes up with a change of settings', () => {
  const changes = (n) => Object.fromEntries(changedSettings(n.base_settings, n).map((k) => [k, [n.base_settings[k], n[k]]]));

  it('what the note was before, and nothing that only looks different', () => {
    const n = edit(note({ pinned: undefined, reminder_at: '2026-12-27T08:00:00Z' }), { reminder_at: '2026-12-27T08:00:00.000Z', color: undefined, tags: ['Home', 'Work'] });
    expect(changes(n)).toEqual({});
    expect(changes(edit(n, { archived: true, color: 'red' }))).toEqual({ archived: [false, true], color: [null, 'red'] });
  });

  it('also a setting that is put back: the change before it may have arrived without its answer', () => {
    let n = edit(note(), { pinned: true, tags: ['Work', 'Home', 'New'] });
    n = edit(n, { pinned: false, tags: ['Work', 'Home'] });
    expect(changes(n)).toEqual({ pinned: [true, false], tags: [['Work', 'Home', 'New'], ['Work', 'Home']] });
    n = edit(edit(note(), { tags: ['work', 'Home'] }), { tags: ['Work', 'Home'] });
    expect(changes(n)).toEqual({ tags: [['work', 'Home'], ['Work', 'Home']] });
  });

  it('when the colour or reminder was changed, which nothing else makes later', () => {
    expect(edit(note(), { pinned: true, tags: [] }).settings_at).toBeUndefined();
    const n = edit(note(), { color: 'red' });
    vi.setSystemTime(Date.parse(now) + 60e3);
    expect(edit(n, { pinned: true, content: 'x' }).settings_at).toBe(n.updated_at);
    expect(edit(n, { reminder_at: now }).settings_at).toBe(new Date().toISOString());
  });

  it('no base for a note that was changed before the app kept one', () => {
    expect(edit(note({ dirty: true }), { pinned: true }).base_settings).toBeUndefined();
  });
});

describe('carry', () => {
  const tags = (list) => ({ tags: list });
  it.each([
    ['one added here, one there', ['A', 'theirs'], ['A'], ['A', 'mine'], ['A', 'theirs', 'mine']],
    ['one taken off here, one there', ['B', 'C'], ['A', 'B', 'C'], ['A', 'B'], ['B']],
    ['written in another case here', ['x', 'work', 'y'], ['work'], ['Work'], ['x', 'Work', 'y']],
    ['added on both sides', ['A', 'new'], ['A'], ['A', 'New'], ['A', 'New']],
    ['nothing changed there: just as it is here, in this order', ['Job'], ['Job'], ['Work', 'Job'], ['Work', 'Job']],
    ['in other languages', ['仕事', 'Äpfel'], ['仕事'], ['仕事', 'äpfel/red'], ['仕事', 'Äpfel', 'äpfel/red']],
  ])('labels: %s', (_, theirs, from, to, both) => expect(carry(tags(theirs), tags(from), tags(to))).toEqual(tags(both)));

  it('undoes what a change did and leaves later changes alone', () => {
    const before = note({ pinned: true });
    const after = edit(before, { archived: true, pinned: false });
    const later = edit(after, { color: 'red', content: 'more' });
    expect(carry(later, after, before)).toEqual({ archived: false, pinned: true });
    const trashed = edit(before, { deleted: true, deleted_at: now });
    expect(carry(trashed, trashed, before)).toEqual({ deleted: false, deleted_at: null });
  });

  it('settingsOf has all eight, also of a note that lacks them', () => {
    expect(settingsOf({})).toEqual({ pinned: false, archived: false, color: null, tags: [], reminder_at: null, reminder_repeat: null, is_template: false, deleted: false });
  });
});
