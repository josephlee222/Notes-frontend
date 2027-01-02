// What people see of an answer that changes what they have.
import { describe, expect, it } from 'vitest';
import { setWord } from '../model/words.js';
import { renameScreen, setLogic } from '../model/project.js';
import { TEMPLATES } from '../templates/index.js';
import { changesOf } from './changes.js';
import { filesOf } from './files.js';
import { files, ICONS, made, readAnswer } from './testing.js';
import { projectFrom } from './read.js';

const PARTS = [{ type: 'text', name: 'left', text: '{count(books)} books' }, { type: 'row', name: 'line', parts: [{ type: 'textField', name: 'draftField', data: 'draft' }, { type: 'button', name: 'add', text: 'Add' }] }];
const CODE = "when.pressed('add', () => {\n  data.books.push({ title: data.draft, done: false });\n  reset('draft');\n});";
const { project } = made(PARTS, CODE);
/** With an answer that has these files. */
const answered = (came, more) => projectFrom(came, { base: project, icons: ICONS, ...more }).project;

describe('what is different', () => {
  it('is nothing when nothing is', () => {
    expect(changesOf(project, project)).toEqual([]);
    expect(changesOf(project, answered(filesOf(project)))).toEqual([]);
  });
  it('is said of the parts and the lines of a screen', () => {
    const now = files([PARTS[0], { ...PARTS[1], parts: [PARTS[1].parts[0], { type: 'button', name: 'add', text: 'Add it' }] }, { type: 'divider', name: 'end' }]);
    const found = changesOf(project, answered({ 'main.json': now['main.json'] }));
    expect(found).toEqual([
      {
        file: 'main.json', title: 'Books · Layout', what: 'changed', parts: { new: ['Divider'], changed: ['Button “Add it”'], gone: [] }, plus: 3, minus: 2, more: 0,
        lines: [
          { sign: '…', text: '' },
          { sign: ' ', text: '    { "type": "row", "name": "line", "parts": [' },
          { sign: ' ', text: '      { "type": "textField", "name": "draftField", "data": "draft" },' },
          { sign: '-', text: '      { "type": "button", "name": "add", "text": "Add" }' },
          { sign: '-', text: '    ] }' },
          { sign: '+', text: '      { "type": "button", "name": "add", "text": "Add it" }' },
          { sign: '+', text: '    ] },' },
          { sign: '+', text: '    { "type": "divider", "name": "end" }' },
          { sign: ' ', text: '  ]' },
          { sign: ' ', text: '}' },
        ],
      },
    ]);
  });
  it('is said of what happens, of the data, and of whole screens', () => {
    const now = answered({
      'main.js': CODE.replace("reset('draft')", "data.draft = ''"),
      'module.json': filesOf(project)['module.json'].replace('"goal": {', '"page": { "kind": "number" },\n    "goal": {').replace('["main"]', '["main", "book"]'),
      'book.json': JSON.stringify({ title: 'Book', bar: [{ name: 'remove', label: 'Delete' }], parts: [{ type: 'text', name: 'title', text: '{given.title}' }] }),
      'book.js': "when.pressed('remove', () => back());",
    });
    const found = changesOf(project, now);
    expect(found.map(({ file, title, what, plus, minus }) => [file, title, what, plus, minus])).toEqual([
      ['module.json', 'Details · Variables', 'changed', 2, 1], ['main.js', 'Books · Logic', 'changed', 1, 1], ['book.json', 'Book · Layout', 'new', 7, 0], ['book.js', 'Book · Logic', 'new', 1, 0],
    ]);
    expect(found[1].lines.filter(({ sign }) => sign !== ' ')).toEqual([{ sign: '-', text: "  reset('draft');" }, { sign: '+', text: "  data.draft = '';" }]);
    expect(found[2].parts).toEqual({ new: ['Text “{given.title}”', 'App bar button “Delete”'], changed: [], gone: [] });
    // (The other way round they go.)
    expect(changesOf(now, project).map(({ file, title, what, plus }) => [file, title, what, plus])).toEqual([['module.json', 'Details · Variables', 'changed', 1], ['main.js', 'Books · Logic', 'changed', 1], ['book.json', 'Book · Layout', 'gone', 0], ['book.js', 'Book · Logic', 'gone', 0]]);
  });
  it('says which data and fields come and go, and Data only where it is about that', () => {
    const was = made([PARTS[0]], '').project;
    const head = JSON.parse(filesOf(was)['module.json']);
    const changed = (fields) => changesOf(was, answered({ 'module.json': JSON.stringify({ ...head, ...fields }) }, { base: was }));
    expect(changed({ icon: 'Star', color: '#1a73e8' })).toMatchObject([{ title: 'Details', plus: 2, minus: 2 }]);
    expect(changed({ icon: 'Star' })[0].parts).toBeUndefined();
    const { draft: _, books, goal } = head.data;
    const data = { books: { ...books, fields: { title: 'text', finished: 'yesno' } }, goal: { ...goal, start: 9 }, week: { kind: 'list' } };
    expect(changed({ data })).toMatchObject([{ title: 'Details · Variables', parts: { new: ['books (finished)', 'week'], changed: ['goal'], gone: ['books (done)', 'draft'] } }]);
  });
  it('is said of the translations of the texts that there are', () => {
    const ja = setWord(setWord({ ...project, languages: ['en', 'ja'] }, 'ja', 'Add', '足す'), 'ja', 'Old', '古い');
    const now = projectFrom({ 'words.json': '{ "ja": { "Add": "追加", "Books": "本" } }' }, { base: ja, icons: ICONS }).project;
    expect(changesOf(ja, now)).toMatchObject([{ file: 'words.json', title: 'Translations', what: 'changed', plus: 2, minus: 1, lines: [{ sign: '+', text: 'Japanese: "Books": "本"' }, { sign: '-', text: 'Japanese: "Add": "足す"' }, { sign: '+', text: 'Japanese: "Add": "追加"' }] }]);
  });
  it('stays short where very much is', () => {
    const many = Array.from({ length: 1500 }, (_, i) => `// ${i}`).join('\n');
    const [long, longer] = [CODE, `${CODE}\n${many}`].map((text) => setLogic(project, 'main', { use: 'code', text }));
    const [change] = changesOf(long, longer);
    expect([change.plus, change.minus, change.lines.length, change.more]).toEqual([1500, 0, 400, 1103]);
    const other = setLogic(project, 'main', { use: 'code', text: many.replaceAll('//', '// no') });
    expect(changesOf(longer, other)[0]).toMatchObject({ plus: 1500, minus: 1504 });
  });
  it('is quick and sums up for any two modules', async () => {
    const all = [...(await Promise.all(TEMPLATES.map(({ load }) => load()))), readAnswer('pays.sonnet').project];
    for (const a of all) {
      for (const b of all) {
        const found = changesOf(a, b);
        if (a === b) expect(found).toEqual([]);
        for (const { file, title, what, lines, more } of found) {
          expect([typeof title, title.length > 0, more]).toEqual(['string', true, 0]);
          const only = (sign) => lines.every((line) => line.sign === sign);
          if (what !== 'changed') expect(only(what === 'new' ? '+' : '-'), file).toBe(true);
        }
      }
    }
    expect(changesOf(project, renameScreen(project, 'main', 'home')).map(({ file, what }) => [file, what])).toEqual([['module.json', 'changed'], ['home.json', 'new'], ['home.js', 'new'], ['main.json', 'gone'], ['main.js', 'gone']]);
  });
});
