import { afterEach, beforeEach, describe, expect, it, test, vi } from 'vitest';

vi.stubGlobal('document', { addEventListener: () => {}, visibilityState: 'visible' });
const { fromMarkdown, isoDate, toMarkdown } = await import('./noteFile');
const { readFrontMatter } = await import('./frontMatter');
const { dateOnly, dateTime, formatDate, friendlyDate, timeOf } = await import('../format');

const NOW = '2026-06-01T10:00:00.000Z';
beforeEach(() => vi.useFakeTimers({ now: new Date(NOW), toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());

const file = (lines, body = '\ntext') => fromMarkdown(`---\n${lines}\n---\n${body}`, { path: 'File name.md' });
const local = (...parts) => new Date(...parts).toISOString();

describe('dates in an imported file', () => {
  test.each([
    ['"2024-03-05T10:00:00.000Z"', '2024-03-05T10:00:00.000Z'],
    ['2024-03-05T10:00:00+08:00', '2024-03-05T02:00:00.000Z'],
    ['2024-03-05 10:00:00 -0530', '2024-03-05T15:30:00.000Z'],
    ['2024-03-05T10:00:00.123456789Z', '2024-03-05T10:00:00.123Z'],
    ['2024-03-05', local(2024, 2, 5)],
    ['2024/3/5 7:08', local(2024, 2, 5, 7, 8)],
  ])('%s is kept', (raw, iso) => {
    expect(file(`created_at: ${raw}\nreminder_at: ${raw}`).note).toMatchObject({ created_at: iso, reminder_at: iso });
  });

  test.each(['2020-13-45', '1850-05-05', '9999-12-31', '2020-02-32T10:00:00Z', '2023-02-29', 'soon', 'Tuesday 5', '"0000-01-01"', '12345', '2024-03/05'])('%s is no date, and stays in the note', (raw) => {
    expect(isoDate(raw.replaceAll('"', ''))).toBeNull();
    const { note } = file(`title: "T"\ncreated_at: ${raw}\nreminder_at: ${raw}`);
    expect(note).toMatchObject({ title: 'T', content: `---\ncreated_at: ${raw}\nreminder_at: ${raw}\n---\n\ntext`, created_at: NOW, reminder_at: null });
  });

  test.each([
    ['edited_at: "2026-02-01T00:00:00Z"\nupdated_at: "2026-05-01T00:00:00Z"\ncreated_at: 2026-01-01T00:00:00Z', '2026-02-01T00:00:00.000Z'],
    ['updated_at: "2026-05-01T00:00:00Z"', '2026-05-01T00:00:00.000Z'], // an older export
    ['modified: 2026-05-01T00:00:00Z\ncreated: 2026-04-01', '2026-05-01T00:00:00.000Z'],
    ['edited_at: "2027-01-01T00:00:00Z"', NOW], // never ahead of us
    ['title: "x"', NOW],
  ])('when it was edited: %s', (lines, at) => expect(file(lines).note.edited_at).toBe(at));

  it('or else when the file was changed', () => {
    const date = new Date('2025-01-02T03:04:05Z');
    expect(fromMarkdown('text', { path: 'a.md', date }).note).toMatchObject({ created_at: date.toISOString(), edited_at: date.toISOString() });
  });
});

describe('files of other apps', () => {
  it('any word can be a key', () => {
    expect(file('__proto__: x\nconstructor: y\ntitle: "T"').note).toMatchObject({ title: 'T', pinned: false, tags: [], reminder_at: null, content: '---\n__proto__: x\nconstructor: y\n---\n\ntext' });
  });

  test.each([
    ['tags:\n  - pasta\n  - "main course"\n  - \'it\'\'s good\'', ['pasta', 'main course', "it's good"]],
    ['tags:\n- pasta\n- quick # and easy', ['pasta', 'quick']],
    ['tags: travel, japan', ['travel', 'japan']],
    ['tags: [travel, "a, b", japan/tokyo]', ['travel', 'a, b', 'japan/tokyo']],
    ['tags: ["travel",\n  "japan"]', ['travel', 'japan']],
    ['tags: "#travel, #japan"', ['travel', 'japan']],
    ['tags: #travel #japan', ['travel', 'japan']],
    ['Tag: Travel\ncategories:\n  - Trips\n  - travel', ['Travel', 'Trips']],
    ['labels: 旅行、日本', ['旅行', '日本']],
    ['tags:\nkeywords: x', []],
    ['tags: カ\u3099イト\u3099', ['ガイド']], // as a Mac writes it
  ])('labels: %s', (lines, tags) => expect(file(lines).note.tags).toEqual(tags));

  test.each([
    ['title: Trip: Japan', 'Trip: Japan'],
    ["title: 'It''s here'", "It's here"],
    ['title: "Caf\\xe9 \\u2603 \\"x\\" \\\\"', 'Café ☃ "x" \\'],
    ['title: C# notes # really', 'C# notes'],
    ['title: a long title that\n  goes on', 'a long title that goes on'],
    ['title: "a long title \\\n  \\ goes on"', 'a long title  goes on'],
    ['title: >-\n  one\n  two', 'one two'],
    ['title: No', 'No'],
    ['title:', 'File name'],
    ['title: ""', ''],
  ])('title: %s', (lines, title) => expect(file(lines).note.title).toBe(title));

  it('the title is the first heading, or what the file is called', () => {
    expect(fromMarkdown('---\ntags: a\n---\n\n# Pasta #\n\nBoil water.', { path: 'Carbonara.md' }).note).toMatchObject({ title: 'Pasta', content: 'Boil water.' });
    expect(fromMarkdown('Boil water.\n\n# Later', { path: 'Recipes/Italian/カルホ\u3099ナーラ.md' }).note).toMatchObject({ title: 'カルボナーラ', content: 'Boil water.\n\n# Later', tags: ['Recipes/Italian'] });
    const byName = (raw) => fromMarkdown(raw, { path: 'Carbonara.md', byName: true }).note;
    expect(byName('# Pasta\n\nBoil water.')).toMatchObject({ title: 'Carbonara', content: '# Pasta\n\nBoil water.' });
    expect(byName('# Carbonara\n\nBoil water.')).toMatchObject({ title: 'Carbonara', content: 'Boil water.' });
  });

  it('settings the app does not have stay at the top of the note', () => {
    const { note } = file('aliases: [a]\ntags: [x]\nrelated: "[[Other]]"\nnested:\n  a: 1\n  - b\n# mine\ncolor: magenta\npinned: yes');
    expect(note).toMatchObject({ tags: ['x'], pinned: true, color: null, content: '---\naliases: [a]\nrelated: "[[Other]]"\nnested:\n  a: 1\n  - b\n# mine\ncolor: magenta\n---\n\ntext' });
  });

  it('a line across the page is not front matter', () => {
    for (const raw of ['---\nJust words\n---\nmore', '---\n\n---\nx', '---\na: 1\nno end', '---', '--- \n- a\n---\n']) expect(fromMarkdown(raw, { path: 'x.md' }).note).toMatchObject({ title: 'x', content: raw });
    expect(readFrontMatter('text\n---\na: 1\n---\n')).toBeNull();
  });

  it('lines end the same way', () => {
    expect(fromMarkdown('---\r\ntags:\r\n  - a\r\nx: 1\r\n---\r\n\r\none\r\ntwo\rthree', { path: 'x.txt' }).note).toMatchObject({ tags: ['a'], content: '---\nx: 1\n---\n\none\ntwo\nthree' });
  });

  it('a title that is too long goes on in the text', () => {
    const { note } = fromMarkdown(`# ${'word '.repeat(80)}\n\ntext`, { path: 'x.md' });
    expect(note.title.length).toBeLessThanOrEqual(255);
    expect(`${note.title} ${note.content}`).toBe(`${'word '.repeat(80).trim()}\n\ntext`);
  });
});

describe('an export and its import', () => {
  const NOTE = { id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', title: 'A', content: 'text', tags: [], pinned: false, archived: false, is_template: false, color: null, reminder_at: null, reminder_repeat: null, created_at: '2026-01-01T00:00:00.000Z', edited_at: '2026-02-01T00:00:00.000Z', updated_at: '2026-05-01T00:00:00.000Z' };
  const back = (n) => fromMarkdown(toMarkdown({ ...NOTE, ...n }), { path: 'zip/Whatever.md' });

  test.each([
    [{}],
    [{ title: '', content: '' }],
    [{ title: '"Quotes" \\ and: #marks — 日本語 😀\u2028', content: '    indented\n\n\n  text  \n\n' }],
    [{ pinned: true, archived: true, is_template: true, color: 'teal', tags: ['a, b', '#x', 'Work/Projects', '"q"', "it's"] }],
    [{ reminder_at: '2026-01-05T08:00:00.000Z' }],
    [{ reminder_at: '2026-01-05T08:00:00.000Z', reminder_repeat: 'FREQ=WEEKLY;BYDAY=MO,TH;DTSTART=20260105T160000;TZID=Asia/Singapore' }],
    [{ content: '\n\n# Heading\n---\ntext' }],
    [{ content: '---\nsource: https://example.com\ntags: [other]\n---\n\ntext' }],
    [{ content: '---\ntitle: mine\n---\ntext' }],
    [{ content: '---\nJust words\n---\ntext' }],
    [{ content: 'one\r\ntwo\r\n' }],
  ])('%j comes back the same', (n) => {
    const { id, ours, note } = back(n);
    const { updated_at, ...rest } = { ...NOTE, ...n };
    expect(updated_at && ours).toBe(true);
    expect({ id, ...note }).toEqual({ ...rest, locked: false, reminder_sent: !!n.reminder_at });
  });

  it('settings of another app go in with ours, for that app', () => {
    const md = toMarkdown({ ...NOTE, content: '---\naliases: [B]\ncssclass: wide\n---\n\ntext' });
    expect(md).toMatch(/^---\ntitle: "A"\n[^]*\nid: "[^"]*"\naliases: \[B\]\ncssclass: wide\n---\n\ntext$/);
    expect(md.match(/^---$/gm)).toHaveLength(2);
  });

  it('older exports are read as before', () => {
    const app = fromMarkdown('---\ntitle: "A"\ntags: ["x"]\npinned: true\ncreated_at: "2026-01-01T00:00:00.000Z"\nupdated_at: "2026-05-01T00:00:00.000Z"\n---\n\n  text');
    expect(app.note).toMatchObject({ title: 'A', tags: ['x'], pinned: true, edited_at: '2026-05-01T00:00:00.000Z', content: '\n  text' });
    const server = fromMarkdown("---\nid: 7c9e6679-7425-40de-944b-e07fc1f90ae7\ntitle: A long title\n  that goes on\ntags:\n- x\nfolder: Work\npinned: false\ncreated_at: '2026-01-01T00:00:00Z'\nupdated_at: '2026-05-01T00:00:00Z'\n---\n\n  text", { path: 'notes/Work/A.md' });
    expect(server).toMatchObject({ id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', note: { title: 'A long title that goes on', tags: ['x', 'Work'], content: '  text' } });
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
