// The request: everything that the maker has is in it, and what it shows is right.
import { beforeAll, describe, expect, it } from 'vitest';
import { blocksFrom } from '../blocks/read/index.js';
import { ENTRIES, entryOf } from '../guide/data/index.js';
import { CATALOGUE, catalogueWords, eventsOf, KINDS, placeOf, PLACES } from '../model/catalogue.js';
import { COLORS, TAKEN } from '../model/names.js';
import { newProject } from '../model/project.js';
import { TEMPLATES } from '../templates/index.js';
import { NAMES } from '../words/exchange.js';
import { askChange, askNew, partLine } from './ask.js';
import { AT, BRIEFS, LONGER, MORE } from './briefs.js';
import { EXAMPLE } from './example.js';
import { filesOf } from './files.js';
import { END, LAST, written } from './format.js';
import { filesIn } from './read.js';
import { resultOf } from './result.js';
import { ICONS, made, read } from './testing.js';

const ALL = { places: PLACES.map(({ id }) => id), languages: Object.keys(NAMES) };
const size = (text) => new TextEncoder().encode(text).length;
let page;
let all;
beforeAll(() => {
  page = askNew({ wish: '  A water tracker\nwith a chart ' });
  all = askNew({ wish: 'A water tracker', ...ALL });
});
const lineOf = (text, start) => text.split('\n').find((line) => line.startsWith(start));

describe('the request for a new module', () => {
  it('has the wish at the top, and how to answer at the end', () => {
    expect(page.split('\n\n').slice(0, 3)).toEqual(['Make a small app for me: a module of Notes, an app for notes. This is what it should do:', 'A water tracker\nwith a chart', 'Where it shows: page. Language: English (en).']);
    expect(page.trimEnd().endsWith(LAST)).toBe(true);
    expect(all).toContain('Where it shows: page, block, panel, action. Language: English (en), with translations into Japanese (ja), Simplified Chinese (zh-Hans), Traditional Chinese (zh-Hant).');
  });
  // (Every new part makes it longer. Once it is too long, what the guide says at length belongs into briefs.js.)
  it('is no longer than people can send', () => {
    expect(size(page)).toBeLessThan(16000);
    expect(size(all)).toBeLessThan(18000);
  });
  it('has everything that can be in a module', () => {
    for (const kind of CATALOGUE) {
      const line = partLine(kind);
      expect(page.split('\n')).toContain(line);
      for (const { key, options = [] } of kind.props) expect(line).toMatch(new RegExp(`[{,] ${key}[:,( ]${options.length ? ` (${options.map(({ value }) => value).join('|')})(\\||[, ])` : ''}`));
      for (const { event } of eventsOf(kind.type)) expect(line.split(']')[0]).toContain(event);
    }
    for (const { kind } of KINDS) expect(lineOf(page, '  - kind:')).toContain(kind);
    for (const word of [...COLORS, ...TAKEN]) expect(page).toContain(word);
    for (const text of [page, all]) expect(text).not.toMatch(/undefined|NaN\b|\[object|\]\(|`[^`\n]/);
  });
  it('has every command and function that the guide has, in other words where there are some', () => {
    const told = ENTRIES.filter(({ chapter, kind }) => ['when-it-runs', 'parts-and-screens', 'own-data', 'messages', 'sums'].includes(chapter) && ['command', 'value'].includes(kind));
    expect(told.length).toBeGreaterThan(80);
    for (const { id, code } of told) {
      const line = BRIEFS[id];
      if (line) expect(all, id).toContain(line);
      else if (line === undefined) expect(all, id).toContain(id.startsWith('part.') ? `.${id.slice(5)}()` : code.split('(')[0]);
    }
    for (const id of MORE) expect(all).toContain(BRIEFS[id] ?? entryOf(id).code);
    // (None of them is about something that isn't there any more.)
    expect(Object.keys(BRIEFS).filter((id) => !entryOf(id))).toEqual([]);
    expect(Object.keys(AT).filter((id) => !placeOf(id))).toEqual([]);
    expect(Object.keys(LONGER).filter((text) => !catalogueWords().includes(text))).toEqual([]);
  });
  // (Each of these was taken for something else by a model.)
  it('says where the code of a screen goes, what stands in an empty column, and how one thing is counted', () => {
    expect(page).toContain('its code in NAME.js: book.json, book.js');
    expect(lineOf(page, '- board [')).toContain('empty: words in every empty column');
    expect(page).toContain("{plural(count(books), 'book', 'books')}");
  });
  it('says that a chart cuts, how one thing is changed, and how little room there is', () => {
    expect(lineOf(page, '- chart: ')).toContain('most: number=7 (only so many show, the last ones)');
    expect(page).toContain("find(data.books, 'id', id).done = true, for (const one of data.books) one.done = false");
    expect(page).toContain('It is used on phones, 360 px wide');
    expect(page).toContain('a choice with from');
  });
  it('says what is new by itself', () => {
    const about = 'A [map](parts.map) with `pins`. It moves.';
    const part = { type: 'map', about, holds: true, only: ['pin'], inside: 'world', does: ['fly'], moved: 'When it was moved', props: [{ key: 'zoom', kind: 'number', name: 'How near', start: 3 }, { key: 'at', kind: 'list', name: 'Pins', help: 'A list of places. Each is a pin.' }, { key: 'keeps', kind: 'data', of: ['text', 'list'], name: 'Keeps' }, { key: 'flat', kind: 'yesno', name: 'Flat' }] };
    expect(partLine(part)).toBe('- map [only in world, parts: only pin, moved, .fly()]: A map with pins. { zoom: number=3, at: list (Pins: A list of places), keeps: text|list, flat: true }');
    expect(partLine({ type: 'line', about: 'A line.', props: [] })).toBe('- line: A line.');
    expect(lineOf(page, "- when.moved('name', (item, column, before) => …): ")).toBeTruthy();
    expect(page).toContain("percent(0.93) = \"93%\"");
  });
  it('only has what there is in its places', () => {
    expect(page).not.toMatch(/note\(\)|noteChange|ui\.close|words\.json|  - (block|panel|action): /);
    for (const { id } of PLACES) expect(lineOf(all, `  - ${id}: `)).toBeTruthy();
    expect(lineOf(askNew({ wish: 'x', places: ['panel'] }), '- note(): ')).toBeTruthy();
    expect(lineOf(all, '- words.json: ')).toContain('"zh-Hant": { "Add a glass"');
  });
  it('is no answer when it is pasted instead of one', () => {
    for (const text of [page, all, askChange({ wish: 'x', files: EXAMPLE })]) expect(filesIn(text)).toMatchObject({ files: {}, asked: true });
    expect(filesIn(`${page}\n${written(EXAMPLE)}`)).toMatchObject({ files: EXAMPLE, whole: true });
  });
});

describe('what the request shows', () => {
  it('an example in which nothing is wrong, and that is all blocks', async () => {
    const found = await resultOf(EXAMPLE, { icons: ICONS, languages: ['en'] });
    expect(found).toMatchObject({ notes: [], problems: [], asCode: 0, left: [], wrong: '' });
    expect(found.things).toBeGreaterThan(2);
    expect(read(written(EXAMPLE)).project).toEqual(found.code);
    // (It goes back the way it was written.)
    expect(filesOf(found.code)).toEqual(EXAMPLE);
  });
  it('code that becomes blocks', () => {
    const action = /when\.opens\(async \(\) => \{.*\}\)(?=\. Without)/.exec(AT.action)[0];
    const { project } = made(
      [{ type: 'button', name: 'add' }, { type: 'textField', name: 'draftField', data: 'draft' }, { type: 'timer', name: 'rest' }, { type: 'board', name: 'plan', items: 'books', field: 'title', parts: [{ type: 'text', name: 'line', text: '{title}' }] }, { type: 'list', name: 'all', items: 'books', parts: [{ type: 'checkbox', name: 'tick', data: 'item.done' }, { type: 'iconButton', name: 'remove' }] }],
      '',
      { places: { page: ['main', 'book'], panel: ['beside'] }, data: { glasses: { kind: 'number' }, names: { kind: 'list' } } },
    );
    const code = [
      "when.pressed('add', () => {\n  data.books.push({ title: data.draft, done: false });\n  reset('draft');\n});",
      "when.pressed('remove', (item, index) => {\n  const before = data.books;\n  data.books = data.books.filter((one) => one.id !== item.id);\n  toast('{title} was deleted', { title: item.title, undo: () => (data.books = before) });\n});",
      "when.edited('tick', (value, item) => {\n  if (value) toast('Well done!');\n});",
      "when.done('rest', () => {\n  data.glasses += 1;\n  part('rest').start();\n});",
      "when.pressed('remove', (book) => {\n  book.pages += 5;\n  find(data.books, 'id', book.id).done = true;\n  for (const one of data.books) one.done = false;\n});",
      "when.moved('plan', (item, column, before) => {\n  if (column !== before) toast(column);\n});",
      "when.changes('glasses', (now, before) => {\n  if (now >= data.goal && before < data.goal) toast('Done');\n});",
      "when.newDay((day, before) => {\n  data.names.push(data.glasses);\n});",
      "when.every(60, () => {\n  data.glasses += 1;\n});",
      "when.notesChange(async () => {\n  data.glasses = (await notes.list({ label: 'Recipes', query: 'soup', limit: 200 })).notes.length;\n});",
      "when.pressed('add', async () => {\n  if (!(await confirm('Delete it?', { ok: 'Delete', danger: true }))) return;\n  const name = await ask('What is it called?', { value: data.draft });\n  if (name) data.draft = name;\n  const size = await choose('Which size?', ['Small', 'Large']);\n  if (size) await tell('Title', size);\n});",
      "when.pressed('add', async () => {\n  const made = await notes.create({ title: data.draft, content: 'Hi', tags: ['Home'] });\n  await notes.update(made.id, { pinned: true });\n  copyText(data.draft);\n  await ui.openNote(made.id);\n});",
      "when.pressed('add', async () => {\n  for (const note of (await notes.list({ label: 'Home', limit: 200 })).notes) {\n    await notes.change(await notes.get(note.id), (one) => ({ content: [one.content, '- Milk'].filter(Boolean).join('\\n') }));\n  }\n});",
      "when.pressed('add', async () => {\n  const label = await choose('Which label?', (await labels.list()).map((one) => one.name));\n  if (label) data.draft = label;\n});",
      "when.pressed('add', () => {\n  part('draftField').hide();\n  part('add').set({ text: t('{n} left', { n: data.goal }) });\n  go('book', find(data.books, 'id', 'a'));\n});\n\nwhen.pressed('draftField', () => back());",
    ];
    const all = { main: code, book: ["when.opens('book', (book) => {\n  data.draft = book.title;\n});"], beside: [action, 'when.noteChange((note) => {\n  data.glasses = words(note.content);\n});'] };
    for (const [name, list] of Object.entries(all)) for (const one of list) expect(blocksFrom(one, { project, name }), one).toMatchObject({ asCode: 0 });
  });
});

describe('the request for a change', () => {
  const ask = (more) => askChange({ wish: 'Add a shop to each thing', files: EXAMPLE, ...more });
  it('has the files as they are, and wants only those that change', () => {
    const text = ask();
    expect(text.split('\n\n').slice(0, 3)).toEqual(['This is a small app, a module of Notes (an app for notes). Change it for me:', 'Add a shop to each thing', 'It is like this now:']);
    expect(text).toContain(`\`\`\`\n${written(EXAMPLE)}\n\`\`\``);
    expect(text).toContain('nothing in it but the files that change, each of them whole, each after a line with its name, like above:');
    expect(text).toContain('=== delete NAME.json ===');
    expect(text.match(/=== main\.js ===/g)).toHaveLength(1);
    expect(text.trimEnd().endsWith(LAST)).toBe(true);
    expect(text).toContain('Data and fields keep their names, or what is in them no longer shows.');
    expect(text).not.toMatch(/undefined|These things are wrong/);
    expect(text.split(END)).toHaveLength(4);
  });
  it('says what is wrong, when that is to be put right', () => {
    expect(ask({ problems: ['- main.js, line 4: No data is called “goal”'] })).toContain('\n\nThese things are wrong in it now. Put them right, too:\n- main.js, line 4: No data is called “goal”\n\nIt is like this now:');
  });
  it('wants the new texts in every language, and takes more languages', () => {
    expect(lineOf(ask({ languages: ['ja', 'en'] }), '- words.json')).toBe('- words.json: translations of new texts only, as all others have theirs: { "en": { "Add a glass": "…" } }. Data in {…} keeps its name; {plural(n, \'glass\', \'glasses\')} can be added or left out.');
    for (const wish of ['Translate it better', 'Friendlier Japanese', '日本語をもっと自然に', '英文再自然一点', '翻譯不太對']) expect(lineOf(ask({ wish, languages: ['ja', 'en'] }), '- words.json')).toContain('- words.json: every text that people read, translated: { "en"');
    expect(lineOf(ask(), '- words.json')).toBe('- words.json: only when translations are wanted. Every text that people read, in ja, zh-Hans, zh-Hant: { "ja": { "Add a glass": "…" } }. Data in {…} keeps its name; {plural(n, \'glass\', \'glasses\')} can be added or left out.');
  });
  it('can be made of any project', async () => {
    for (const project of [newProject(), ...(await Promise.all(TEMPLATES.map(({ load }) => load())))]) {
      const files = filesOf(project);
      const text = ask({ files, places: Object.keys(project.places), languages: [project.language, ...project.languages.filter((one) => one !== project.language)] });
      expect(text).toContain(written(files));
      expect(filesIn(text), project.name).toMatchObject({ files: {}, asked: true });
      expect(text, project.name).not.toMatch(/undefined|\[object/);
    }
  });
});
