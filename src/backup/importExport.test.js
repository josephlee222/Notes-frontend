// Notes that leave one account in a zip file and come back in another one, or in the same.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newZip, readZip } from './zip';

vi.stubGlobal('document', { addEventListener: () => {}, visibilityState: 'visible' });
const disk = new Map();
vi.stubGlobal('localStorage', { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v), removeItem: (k) => disk.delete(k) });
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });

let rows; // the notes of the account on this device
let since; // when they were last synced
vi.mock('../db', () => ({
  onExternalChange: () => {},
  getMeta: async () => since,
  derived: async (_, fn) => fn([...rows.values()]),
  storeRemoteNotes: async (notes) => notes.forEach((n) => rows.set(n.id, n)),
  changeNotes: async (ids, fn) => ids.forEach((id) => ((n) => n && rows.set(id, n))(fn(rows.get(id)))),
}));
vi.mock('../session', () => ({ onSignOut: () => {}, accountChanged: () => false, sessionEpoch: () => 0, sessionSignal: () => new AbortController().signal, signingOut: () => false }));
vi.mock('../liveSessions', () => ({ liveCovers: () => false, liveUnsent: () => false }));
let key; // whether locked notes are open
let hasPin; // whether the account has one
vi.mock('../lock', () => ({
  hasLock: () => hasPin || key,
  getDek: () => key,
  isUnlocked: () => key,
  encryptNote: async (x) => `secret ${JSON.stringify(x)}`,
  decryptNote: async (x) => (key ? JSON.parse(x.slice(7)) : Promise.reject(new Error('Locked'))),
}));
const { API_BASE } = await import('../config');
const server = new Map(); // every upload, by its name there: { blob, owner, … }
let account;
let refuse; // what the server says to an upload
const upload = vi.fn(async (file, kind) => {
  if (refuse) throw refuse;
  const blob = new Blob([await file.arrayBuffer()]);
  const id = `00000000-0000-4000-8000-${String(server.size + 1).padStart(12, '0')}`;
  const end = /[^.]*$/.exec(file.name)[0];
  const sort = { png: 'image', webm: kind ? 'file' : 'audio' }[end] || 'file';
  const row = { url: `${API_BASE}/uploads/${id}.${end}`, filename: `${id}.${end}`, original_name: file.name, size: file.size, kind: sort, owner: account, blob };
  server.set(row.filename, row);
  return row;
});
vi.mock('../api', async (orig) => ({ ...(await orig()), Api: { upload: (...a) => upload(...a) }, api: async () => ({ images: [...server.values()].filter((u) => u.owner === account).reverse() }) }));
vi.stubGlobal('fetch', async (url) => {
  const row = server.get(/([^/]+)\?download=1$/.exec(url)[1]);
  return new Response(row?.blob, { status: row ? 200 : 404 });
});

const { exportNotes } = await import('./exportNotes');
const { importNotes } = await import('./importNotes');
const { getLabelPrefs, setLabelPrefs } = await import('../labels');
const { newNote } = await import('../sync');

const signal = new AbortController().signal;
const bring = (blob, options) => importNotes([].concat(blob).map((b) => (b.name ? b : new File([b], 'notes.zip'))), { signal, ...options });
const signIn = (name) => {
  account = name;
  rows = new Map();
  since = '2026-01-01T00:00:00.000Z';
  disk.clear();
  setLabelPrefs({ pinned: [], colors: {}, extra: [], sort: 'az' });
};
const add = (n) => {
  const note = { ...newNote({ created_at: '2026-01-01T00:00:00.000Z', edited_at: '2026-02-01T00:00:00.000Z', ...n }), dirty: false, permission: n.permission || 'owner' };
  rows.set(note.id, note);
  return note;
};
const put = async (name, text, kind) => (await upload(new File([text], name), kind)).url;
const namesIn = async (blob) => (await readZip(blob, String)).map((e) => e.name).sort();
const textIn = async (blob, name) => new TextDecoder().decode(await (await readZip(blob, String)).find((e) => e.name === name).bytes());
/** The notes here as an import should give them back, whatever their ids; a file by what is in it. */
const shown = async () => {
  const out = [];
  for (const { title, content, encrypted, tags, pinned, archived, color, is_template, reminder_at, created_at, edited_at } of rows.values()) {
    let text = encrypted || content;
    for (const [url, name] of text.matchAll(/https?:[^)\s"]*\/uploads\/([\w.-]+)/g)) text = text.replace(url, `<${server.get(name)?.owner === account} ${await server.get(name)?.blob.text()}>`);
    out.push({ title, text, tags, pinned, archived, color, is_template, reminder_at, created_at, edited_at });
  }
  return out.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
};
const zipOf = async (files) => {
  const zip = newZip();
  for (const [name, text] of Object.entries(files)) await zip.add(name, text, new Date(2025, 0, 2));
  return zip.blob();
};

beforeEach(() => {
  server.clear();
  upload.mockClear();
  refuse = null;
  key = hasPin = false;
  signIn('ana');
});

async function samples() {
  const png = await put('Trip (1).png', 'PNG');
  add({ title: 'Trip', content: `![Trip](${png}) and again ${png}。次\n\n<img src="${png}">` });
  add({ title: 'Papers', content: `[📎 計画.pdf](${await put('計画.pdf', 'PDF', 'file')} "attachment 1 KB")\n\n![🎤 memo](${await put('memo.webm', 'SOUND')})` });
  add({ title: 'Groceries', content: '- [ ] milk\n- [x] eggs', color: 'green', tags: ['Home', 'Home/Shopping'], pinned: true });
  add({ title: 'groceries', content: '    keep my indent\n\n\n', archived: true });
  add({ title: '', content: 'no title', is_template: true });
  add({ title: 'Twice', content: 'same' });
  add({ title: 'Twice', content: 'same' });
  add({ title: 'CON', content: '`files/x.png` is text', reminder_at: '2020-01-01T08:00:00.000Z' });
  add({ title: 'Notes. ', content: 'see [[Groceries]]', reminder_at: '2090-01-01T08:00:00.000Z' });
}

describe('an account that moves', () => {
  it('has the same notes, with their files', async () => {
    await samples();
    setLabelPrefs({ colors: { home: 'green', work: 'red' }, pinned: ['Home'], extra: ['Empty label'] });
    const before = await shown();
    const out = await exportNotes({ signal });
    expect(out).toMatchObject({ notes: 9, files: 3, locked: 0, noFile: [], tooMuch: [] });
    expect(await namesIn(out.blob)).toEqual(['CON_.md', 'Groceries.md', 'Notes.md', 'Papers.md', 'Trip.md', 'Twice (2).md', 'Twice.md', 'Untitled.md', 'files/Trip (1).png', 'files/memo.webm', 'files/計画.pdf', 'groceries (2).md', 'notes.json']);
    expect(await textIn(out.blob, 'Trip.md')).toMatch(/!\[Trip\]\(files\/Trip%20%281%29\.png\) and again/);

    signIn('ben');
    setLabelPrefs({ colors: { work: 'blue' } });
    expect(await bring(out.blob)).toMatchObject({ notes: 9, files: 3, here: 0, other: [], error: '' });
    expect(await shown()).toEqual(before);
    expect([...rows.values()].filter((n) => n.reminder_sent).map((n) => n.title)).toEqual(['CON']);
    expect(getLabelPrefs()).toMatchObject({ colors: { home: 'green', work: 'blue' }, pinned: ['Home'], extra: ['Empty label'] });

    // Again: nothing is added, and no file is sent.
    upload.mockClear();
    expect(await bring(out.blob)).toMatchObject({ notes: 0, files: 0, here: 9 });
    expect(rows.size).toBe(9);
    expect(upload).not.toHaveBeenCalled();
  });

  it('whatever its files are called, they are files', async () => {
    const [text, md, info] = [await put('todo.txt', 'a file', 'file'), await put('README.md', '# a file', 'file'), await put('notes.json', '{"app":"Cloud Notepad"}', 'file')];
    const [video, voice] = [await put('clip.webm', '\x1a\x45\xdf\xa3 V_VP9 pictures', 'file'), await put('memo.webm', '\x1a\x45\xdf\xa3 A_OPUS sound')];
    add({ title: 'All', content: `[📎 todo.txt](${text}) [📎 README.md](${md}) [📎 notes.json](${info}) [📎 clip.webm](${video}) ![🎤 memo](${voice})` });
    setLabelPrefs({ colors: { home: 'green' } });
    const before = await shown();
    const { blob } = await exportNotes({ signal });
    signIn('ben');
    expect(await bring(blob)).toMatchObject({ notes: 1, files: 5, other: [], unreadable: [] });
    expect(await shown()).toEqual(before);
    expect(getLabelPrefs().colors).toEqual({ home: 'green' });
    const kinds = Object.fromEntries([...server.values()].filter((u) => u.owner === 'ben').map((u) => [u.original_name, u.kind]));
    expect(kinds).toMatchObject({ 'clip.webm': 'file', 'memo.webm': 'audio' });
  });

  it('links that lead elsewhere or stand close together stay what they are', async () => {
    const [plan, one, two] = [await put('plan.pdf', 'PDF', 'file'), await put('一.png', '1'), await put('二.png', '2')];
    add({ title: 'Links', content: `[📎 plan.pdf](${plan}) from https://example.com/files/plan.pdf and files/plan.pdf\n\n${one}、${two}と` });
    add({ title: 'Many', content: `${'files/'.repeat(20000)}${one}` });
    const before = await shown();
    const { blob } = await exportNotes({ signal });
    expect(await namesIn(blob)).toContain('files/plan (2).pdf');
    signIn('ben');
    await bring(blob);
    expect(await shown()).toEqual(before);
  });

  it('another file of the same name and size is not taken for this one', async () => {
    add({ title: 'Mine', content: `![list](${await put('list.png', 'one')})` });
    const before = await zipOf({ 'a.md': '![](list.png)', 'list.png': 'two' });
    expect(await bring(before)).toMatchObject({ notes: 1, files: 1 });
    expect((await shown()).map((n) => n.text)).toEqual(['![](<true two>)', '![list](<true one>)']);
    expect(await bring(before)).toMatchObject({ notes: 0, files: 0, here: 1 });
  });

  it('the same picture in two folders', async () => {
    const vault = await zipOf({ 'a/One.md': '![](logo.png)', 'a/logo.png': 'LOGO', 'b/Two.md': '![](logo.png)', 'b/logo.png': 'LOGO', 'c/Three.md': '![](logo.png)', 'c/logo.png': 'OTHR' });
    expect(await bring(vault)).toMatchObject({ notes: 3 });
    const before = await shown();
    expect(before.map((n) => n.text)).toEqual(['![](<true LOGO>)', '![](<true OTHR>)', '![](<true LOGO>)']);
    expect(await bring(vault)).toMatchObject({ notes: 0, files: 0, here: 3 });
    expect(await shown()).toEqual(before);
  });

  it('knows its own notes again, and brings back what was changed or deleted', async () => {
    await samples();
    const { blob } = await exportNotes({ signal });
    const [trip, papers, groceries] = [...rows.values()];
    rows.set(trip.id, { ...trip, deleted: true });
    rows.set(papers.id, { ...papers, tags: ['new'] });
    rows.set(groceries.id, { ...groceries, content: 'changed' });
    upload.mockClear();
    expect(await bring(blob)).toMatchObject({ notes: 2, files: 0, here: 7 });
    expect(upload).not.toHaveBeenCalled(); // its pictures are still there
    expect(new Map([...rows.values()].slice(9).map((n) => [n.title, n.content]))).toEqual(new Map([['Trip', trip.content], ['Groceries', groceries.content]]));
  });

  it('can go on after it was stopped, and adds the files that were missing', async () => {
    await samples();
    const before = await shown();
    const { blob } = await exportNotes({ signal });
    signIn('ben');
    refuse = Object.assign(new Error('Your storage is full'), { status: 413 });
    const first = await bring(blob);
    expect(first).toMatchObject({ notes: 9, files: 0, noFileWhy: 'Your storage is full' });
    expect(first.noFile.sort()).toEqual(['files/Trip (1).png', 'files/memo.webm', 'files/計画.pdf']);
    refuse = null;
    expect(await bring(blob)).toMatchObject({ notes: 0, files: 3, here: 9, noFile: [] });
    expect(await shown()).toEqual(before);

    signIn('cleo');
    const ctrl = new AbortController();
    const half = await bring(blob, { signal: ctrl.signal, onProgress: ({ reading, done }) => !reading && done === 4 && ctrl.abort() });
    expect(half.cancelled).toBe(true);
    expect(half.notes).toBeGreaterThan(3);
    expect(half.notes).toBe(rows.size);
    expect(half.notes + half.left).toBe(9);
    expect(await bring(blob)).toMatchObject({ here: half.notes, notes: half.left });
    expect(await shown()).toEqual(before);
  });

  it('locked notes go along while they are open, and are locked again where they can be', async () => {
    const lock = (title, extra) => add({ title: '', content: '', locked: true, encrypted: `secret ${JSON.stringify({ title, content: 'diary' })}`, ...extra });
    lock('One');
    lock('Two');
    rows.set('new', { ...lock('Three'), id: 'new', dirty: true });
    expect(await exportNotes({ signal })).toMatchObject({ notes: 0, locked: 4, unsent: 1 });
    rows.delete('new');
    key = true;
    const { blob, notes } = await exportNotes({ signal });
    expect(notes).toBe(3);
    expect(await bring(blob)).toMatchObject({ here: 3, notes: 0 });
    key = false;
    expect(await bring(blob)).toMatchObject({ closed: 3, notes: 0 });
    signIn('ben');
    expect(await bring(blob)).toMatchObject({ notes: 3, opened: 3 });
    signIn('cleo');
    key = true;
    expect(await bring(blob)).toMatchObject({ notes: 3, opened: 0 });
    const locked = [...rows.values()].map((n) => [n.title, n.content, n.locked, n.encrypted]);
    expect(locked).toContainEqual(['', '', true, 'secret {"title":"Two","content":"diary"}']);

    // Again, with the lock closed since: they can't be compared, and no readable copies are made of them.
    hasPin = true;
    key = false;
    expect(await bring(blob)).toMatchObject({ notes: 0, locked: 3, opened: 0, left: 0 });
    expect(rows.size).toBe(3);
    expect(await bring(blob, { unlock: async () => (key = true) })).toMatchObject({ here: 3, notes: 0, locked: 0 });
    // Signing out while it asks doesn't wait for an answer.
    key = false;
    const ctrl = new AbortController();
    expect(await bring(blob, { signal: ctrl.signal, unlock: () => new Promise(() => ctrl.abort()) })).toMatchObject({ cancelled: true, notes: 0 });
  });

  it('notes of others are in a folder of their own, and files that are gone keep their links', async () => {
    const gone = `${API_BASE}/uploads/bbbbbbbb-0000-4000-8000-000000000000.png`;
    add({ title: 'Theirs', content: `![x](${await put('x.png', 'X')}) ![y](${gone})`, permission: 'view', owner_name: 'Ben' });
    const { blob, noFile } = await exportNotes({ signal });
    expect(noFile).toEqual(['y.png']);
    expect(await namesIn(blob)).toEqual(['Shared with me/Theirs.md', 'files/x.png', 'notes.json']);
    const md = await textIn(blob, 'Shared with me/Theirs.md');
    expect(md).toContain('shared_by: "Ben"');
    expect(md).toContain(`![x](../files/x.png) ![y](${gone})`);
    signIn('cleo');
    expect(await bring(blob)).toMatchObject({ notes: 1, files: 1 });
    expect([...rows.values()][0]).toMatchObject({ title: 'Theirs', tags: [] });
  });

  it('a device that has no notes yet doesn’t make an empty export', async () => {
    expect(await exportNotes({ signal })).toMatchObject({ notes: 0 }); // an account without any
    since = undefined;
    await expect(exportNotes({ signal })).rejects.toThrow("Couldn't load your notes");
    add({ title: 'Written here', dirty: true });
    expect(await exportNotes({ signal })).toMatchObject({ notes: 1 });
  });

  it('without files the links stay', async () => {
    await samples();
    const before = [...rows.values()].map((n) => n.content);
    const { blob, files } = await exportNotes({ signal, withFiles: false });
    expect(files).toBe(0);
    signIn('ben');
    await bring(blob);
    expect([...rows.values()].map((n) => n.content)).toEqual(before);
  });
});

describe('files of other apps', () => {
  it('an Obsidian vault', async () => {
    const vault = await zipOf({
      'Vault/.obsidian/app.json': '{}',
      'Vault/.trash/Old.md': 'old',
      'Vault/Pasta.md': '---\ntags:\n  - food\naliases: [Noodles]\n---\n\n# How to cook\n\n![[pot.png|300]] ![pan](<img/my pan.png> "Pan") ![](img/my%20pan.png?x#y) [[Menu]] [plan](img/plan.pdf)\n\n![[plan.pdf]] [[plan.pdf]] ![[missing.png]] ![web](https://example.com/pot.png)\n\n`![[pot.png]]`\n\n```\n![](img/pot.png)\n```\n\n[ref]: img/pot.png\n<img width="3" src="img/pot.png">',
      'Vault/Weekly/Menu.md': 'See [[Pasta]]. ![](../img/pot.png)',
      'Vault/img/pot.png': 'POT',
      'Vault/img/my pan.png': 'PAN',
      'Vault/img/plan.pdf': 'PLAN',
      'Vault/img/unused.png': 'U',
    });
    const report = await bring(vault);
    expect(report).toMatchObject({ notes: 2, files: 3, other: ['Vault/img/unused.png'], noFile: [], unreadable: [] });
    const [pot, pan, plan] = ['pot.png', 'my pan.png', 'plan.pdf'].map((n) => [...server.values()].find((u) => u.original_name === n).url);
    const [pasta, menu] = [...rows.values()].sort((a, b) => b.title.localeCompare(a.title));
    expect(pasta).toMatchObject({ title: 'Pasta', tags: ['food', 'Vault'], edited_at: new Date(2025, 0, 2).toISOString() });
    expect(pasta.content).toBe(
      `---\naliases: [Noodles]\n---\n\n# How to cook\n\n![pot](${pot}) ![pan](${pan} "Pan") ![](${pan}) [[Menu]] [plan](${plan})\n\n[📎 plan.pdf](${plan} "attachment 4 B") [plan](${plan}) ![[missing.png]] ![web](https://example.com/pot.png)\n\n\`![[pot.png]]\`\n\n\`\`\`\n![](img/pot.png)\n\`\`\`\n\n[ref]: ${pot}\n<img width="3" src="${pot}">`,
    );
    expect(menu).toMatchObject({ title: 'Menu', tags: ['Vault/Weekly'], content: `See [[Pasta]]. ![](${pot})` });
    expect(await bring(vault)).toMatchObject({ notes: 0, files: 0, here: 2 });
  });

  it('Notion: a zip in a zip, with ids in all names', async () => {
    const [a, b] = ['1a2b3c4d5e6f708192a3b4c5d6e7f809', '0f1e2d3c4b5a69788796a5b4c3d2e1f0'];
    const part = await zipOf({ [`Projects ${a}.md`]: `# Projects\n\n[Plan](Projects%20${a}/Plan%20${b}.md)`, [`Projects ${a}/Plan ${b}.md`]: '# Plan\n\n![](Untitled.png)', [`Projects ${a}/Untitled.png`]: 'PNG', [`Projects ${a}/Empty ${b}.md`]: '' });
    expect(await bring(await zipOf({ 'ExportBlock-1-Part-1.zip': part }))).toMatchObject({ notes: 3, files: 1, other: [], unreadable: [] });
    expect([...rows.values()].map((n) => [n.title, n.tags]).sort()).toEqual([['Empty', ['Projects']], ['Plan', ['Projects']], ['Projects', []]]);
    // Next to notes it is a file like others.
    expect(await bring(await zipOf({ 'more.zip': part, 'a.md': 'text' }))).toMatchObject({ notes: 1, other: ['more.zip'] });
  });

  it('Google Keep', async () => {
    const keep = (n) => JSON.stringify({ color: 'DEFAULT', isTrashed: false, isPinned: false, isArchived: false, textContent: '', title: '', userEditedTimestampUsec: 1700000000000000, createdTimestampUsec: 1600000000000000, ...n });
    const report = await bring(await zipOf({
      'Takeout/Keep/Labels.txt': 'Home',
      'Takeout/Keep/Shop.html': '<html>',
      'Takeout/Keep/Shop.json': keep({ title: 'Shop', color: 'CERULEAN', isPinned: true, labels: [{ name: 'Home' }], listContent: [{ text: 'milk', isChecked: false }, { text: 'eggs', isChecked: true }] }),
      'Takeout/Keep/Photo.json': keep({ textContent: 'Look', isArchived: true, attachments: [{ filePath: 'a1.jpeg', mimetype: 'image/jpeg' }] }),
      'Takeout/Keep/a1.jpg': 'JPG',
      'Takeout/Keep/Old.json': keep({ isTrashed: true, textContent: 'old' }),
      'Takeout/Other/settings.json': '{"a":1}',
    }));
    expect(report).toMatchObject({ notes: 2, files: 1, trashed: 1, other: ['Takeout/Other/settings.json'] });
    const [shop, photo] = [...rows.values()].sort((a, b) => b.title.localeCompare(a.title));
    expect(shop).toMatchObject({ title: 'Shop', content: '- [ ] milk\n- [x] eggs', color: 'blue', pinned: true, tags: ['Home'], edited_at: '2023-11-14T22:13:20.000Z', created_at: '2020-09-13T12:26:40.000Z' });
    expect(photo).toMatchObject({ archived: true, content: `Look\n\n[📎 a1.jpg](${[...server.values()][0].url} "attachment 3 B")` });
  });

  it('several files at once, of which some can’t be used', async () => {
    const report = await bring([
      new File(['# One\n\ntext'], 'one.md'),
      new File(['---\ntitle: ".NET"\n---\ndot'], '.NET.md'),
      new File([new Uint8Array([0, 5, 22, 7])], '._one.md'),
      new File(['x'], '.DS_Store'),
      new File([new Uint8Array([0x61, 0, 0, 1])], 'program.txt'),
      new File(['x'.repeat(2_000_001)], 'long.txt'),
      new File([`---\ntags: [${Array.from({ length: 60 }, (_, i) => `l${i}`)}]\n---\n`], 'many.md'),
      new File(['not a zip'], 'broken.zip'),
      new File(['x'], 'letter.docx'),
    ]);
    expect(report).toMatchObject({ notes: 3, unreadable: ['broken.zip', 'program.txt'], tooLong: ['long.txt'], labels: ['many'], other: ['letter.docx'] });
    expect([...rows.values()].map((n) => [n.title, n.content, n.tags.length])).toEqual([['One', 'text', 0], ['.NET', 'dot', 0], ['many', '', 50]]);
  });

  it('a damaged picture is named, and its note comes in without it', async () => {
    const data = new Uint8Array(await (await zipOf({ 'a.md': '![](p.png)', 'p.png': 'PICTURE' })).arrayBuffer());
    data[new TextDecoder('latin1').decode(data).indexOf('PICTURE')] = 0;
    expect(await bring(new Blob([data]))).toMatchObject({ notes: 1, files: 0, unreadable: ['p.png'], noFile: [], other: [] });
  });

  it('a folder, and the server’s own export', async () => {
    const inFolder = (path, text) => Object.defineProperty(new File([text], path.split('/').pop()), 'webkitRelativePath', { value: path });
    expect(await bring([inFolder('Trip/a.md', '![](p.png)'), inFolder('Trip/p.png', 'P'), inFolder('Trip/data.zip', 'Z')])).toMatchObject({ notes: 1, files: 1, other: ['Trip/data.zip'] });
    const name = 'cccccccc-0000-4000-8000-000000000000.png';
    const other = 'dddddddd-0000-4000-8000-000000000000.txt';
    const text = `---\nid: x\ntitle: A\ntags:\n- Work\ncreated_at: '2026-01-01T00:00:00Z'\nupdated_at: '2026-01-02T00:00:00Z'\n---\n![](${API_BASE}/uploads/${name})`;
    expect(await bring(await zipOf({ 'notes/Work/A.md': text, [`images/${name}`]: 'PIC', [`images/${other}`]: 'a file', 'left-out.txt': 'x', 'notes.json': '{"app":"Cloud Notepad"}' }))).toMatchObject({ notes: 1, files: 1, other: [`images/${other}`] });
    expect([...rows.values()].at(-1)).toMatchObject({ title: 'A', tags: ['Work'], content: `![](${[...server.values()].at(-1).url})` });
  });
});
