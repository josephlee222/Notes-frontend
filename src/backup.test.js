import { afterEach, beforeEach, describe, expect, it, test, vi } from 'vitest';
import { exportNotes, parseMarkdown } from './backup';
import { dateOnly, dateTime, formatDate, friendlyDate, timeOf } from './format';

// backup.js reaches the notes store (IndexedDB) to save what it reads; reading a file doesn't.
let notes = [];
vi.mock('./notes', () => ({ addLabel: (l, x) => [...l, x], dedupeLabels: (l) => l, allNotes: () => notes, createNote: () => null }));
vi.mock('./lock', () => ({ decryptNote: () => null, getDek: () => null }));

const file = (lines) => parseMarkdown(`---\n${lines}\n---\n\ntext`, 'x.md');

describe('dates in an imported file', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-06-01T10:00:00Z') }));
  afterEach(() => vi.useRealTimers());

  test.each([
    ['"2024-03-05T10:00:00.000Z"', '2024-03-05T10:00:00.000Z'],
    ['2024-03-05T10:00:00+08:00', '2024-03-05T02:00:00.000Z'],
    ['2024-03-05', '2024-03-05T00:00:00.000Z'],
  ])('%s is kept', (raw, iso) => {
    expect(file(`created_at: ${raw}\nreminder_at: ${raw}`)).toMatchObject({ created_at: iso, reminder_at: iso });
  });

  test.each(['2020-13-45', '1850-05-05', '9999-12-31', '2020-02-32T10:00:00Z', 'soon', 'Tuesday 5', '"0000-01-01"', '12345', '[1, 2]', 'true', ''])('%s is left out', (raw) => {
    expect(file(`title: "T"\ncreated_at: ${raw}\nreminder_at: ${raw}`)).toMatchObject({ title: 'T', content: '\ntext', created_at: '2026-06-01T10:00:00.000Z', reminder_at: null });
  });

  it('any word can be a key', () => {
    expect(file('__proto__: x\nconstructor: y\ntitle: "T"')).toMatchObject({ title: 'T', pinned: false, tags: [], reminder_at: null });
  });
});

describe('when a note was edited', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-06-01T10:00:00Z') }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test.each([
    ['edited_at: "2026-02-01T00:00:00Z"\nupdated_at: "2026-05-01T00:00:00Z"', '2026-02-01T00:00:00.000Z'],
    ['updated_at: "2026-05-01T00:00:00Z"', '2026-05-01T00:00:00.000Z'], // an older export
    ['edited_at: "2027-01-01T00:00:00Z"', '2026-06-01T10:00:00.000Z'],
    ['title: "x"', '2026-06-01T10:00:00.000Z'],
  ])('%s', (lines, at) => expect(file(lines).edited_at).toBe(at));

  it('is in an export, next to its version, and is the date of the file', async () => {
    vi.useRealTimers();
    let blob;
    vi.stubGlobal('document', { createElement: () => ({ click: () => {}, remove: () => {} }), body: { appendChild: () => {} } });
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => ((blob = b), 'blob:x'));
    notes = [{ title: 'A', content: 'text', created_at: '2026-01-01T00:00:00.000Z', edited_at: '2026-02-01T00:00:00.000Z', updated_at: '2026-05-01T00:00:00.000Z' }];
    await exportNotes();
    const zip = await (await import('jszip')).default.loadAsync(await blob.arrayBuffer());
    const md = await zip.file('A.md').async('string');
    expect(md).toContain('edited_at: "2026-02-01T00:00:00.000Z"\nupdated_at: "2026-05-01T00:00:00.000Z"');
    expect(parseMarkdown(md, 'A.md')).toMatchObject({ title: 'A', edited_at: '2026-02-01T00:00:00.000Z' });
    expect(zip.file('A.md').date.toISOString()).toBe('2026-02-01T00:00:00.000Z');
  });
});

describe('a date that isn’t one, in a note on this device', () => {
  test.each(['soon', '2020-13-45T00:00:00Z'])('%s shows as nothing', (bad) => {
    for (const show of [dateTime, dateOnly, friendlyDate, (d) => timeOf(new Date(d)), (d) => formatDate(new Date(d), { month: 'short' })]) expect(show(bad)).toBe('');
  });
  it('and a good one as before', () => {
    expect(dateOnly('2024-03-05T12:00:00Z')).toMatch(/2024/);
    expect(formatDate(Date.UTC(2024, 2, 5, 12), { year: 'numeric' })).toBe('2024');
  });
});
