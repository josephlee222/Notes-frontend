import { beforeAll, describe, expect, it } from 'vitest';
import { addImport } from '../code/imports.js';
import { newProject } from '../model/project.js';
import { CHAPTERS, ENTRIES, entryOf } from './data/index.js';
import { putExample, targetOf, usesOf, wholeOf, withExample } from './example.js';
import { briefOf, inlineOf, nameOf } from './entry.js';
import { byChapter, makeIndex, marks, near, termsOf } from './find.js';
import { piecesOf } from './highlight.js';
import { readable } from './words.js';

describe('the search', () => {
  let index;
  const ids = (query) => index.find(query).found.map(({ entry }) => entry.id);
  const first = (query, n = 1) => ids(query).slice(0, n);
  beforeAll(() => {
    index = makeIndex(ENTRIES, { chapters: CHAPTERS, words: readable });
  });

  it('finds by name, the name first', () => {
    expect(first('notes.create')).toEqual(['notes.create']);
    expect(first('notes.create(')).toEqual(['notes.create']);
    expect(first('notes create')).toEqual(['notes.create']);
    expect(first('create')).toEqual(['notes.create']);
    expect(first('toast', 2).sort()).toEqual(['toast', 'ui.toast']);
    expect(first('updatemany')).toEqual(['notes.updateMany']);
    expect(first('many')).toEqual(['notes.updateMany']);
    expect(first('rou')).toEqual(['round']);
    expect(first('no_click')).toEqual(['error:no_click']);
    expect(first('data')).toEqual(['data']);
  });
  it('finds by plain words', () => {
    const has = (query, id, n = 8) => expect(first(query, n), query).toContain(id);
    has('save', 'storage.set', 10);
    has('timer', 'when.every');
    has('delete', 'storage.delete');
    has('picture', 'uploads.add');
    has('dark mode', 'theme');
    has('random number', 'random');
    has('button', 'parts.button');
    has('translate', 'tip-languages');
    has('undo', 'toast', 12);
    has('how many calls', 'limits-calls');
    has('localStorage', 'sandbox');
    has('clipboard', 'copyText');
    has('is pressed', 'when.pressed');
    has('open a note', 'ui.openNote');
    has('how do I save something', 'data', 1);
    has('how do I make a button', 'parts.button', 3);
    has('add to a note', 'notes.change', 2);
    has('are you sure', 'confirm', 2);
    has('ask the user', 'ask', 2);
    has('too many requests', 'error:rate_limited');
    has('play a sound', 'sandbox');
  });
  it('allows a slip of the pen', () => {
    expect(first('tosat', 2)).toContain('toast');
    expect(first('notes.craete')).toEqual(['notes.create']);
    expect(first('pciture', 6)).toContain('parts.picture');
    expect(first('storge', 6).some((id) => id.startsWith('storage'))).toBe(true);
    expect(index.find('tosat').terms).toEqual(['toast']);
    expect(near('abcd', 'abdc')).toBe(true);
    expect(near('cat', 'car')).toBe(false);
  });
  it('finds nothing for nothing and for nonsense', () => {
    expect(ids('')).toEqual([]);
    expect(ids('  . ')).toEqual([]);
    expect(ids('qqqxzzz')).toEqual([]);
  });
  it('finds in the language that is spoken, too', () => {
    const words = { 'Makes a new note. Gives it back, with its id.': '新しいノートを作ります。', Toasts: 'トースト' };
    const own = makeIndex([{ id: 'notes.create', kind: 'method', code: 'await notes.create(fields)', text: 'Makes a new note. Gives it back, with its id.', chapter: 'x' }, { id: 'toast', kind: 'command', code: 'toast(text)', text: 'Says something.', chapter: 'x' }], { translate: (text) => words[text] || text });
    expect(own.find('ノート').found.map(({ entry }) => entry.id)).toEqual(['notes.create']);
    expect(own.find('作ります').found.map(({ entry }) => entry.id)).toEqual(['notes.create']);
    expect(own.find('makes').found).toHaveLength(1);
  });
  it('is quick', () => {
    const queries = ['n', 'no', 'notes', 'save a picture', 'pciture', 'qqqxzzz', 'how do I keep data'];
    const before = performance.now();
    for (let i = 0; i < 5; i++) queries.forEach((query) => index.find(query));
    expect((performance.now() - before) / (5 * queries.length)).toBeLessThan(25);
  });
  it('puts the chapter with the best one first', () => {
    const groups = byChapter(index.find('save').found);
    expect(groups.length).toBeGreaterThan(2);
    expect(new Set(groups.map(({ chapter }) => chapter)).size).toBe(groups.length);
    expect(byChapter(index.find('notes.create').found)[0].chapter).toBe('the-notes');
  });
  it('marks what was found', () => {
    const marked = (text, query) => marks(text, termsOf(query)).map(([from, to]) => text.slice(from, to));
    expect(marked('Saves a value under a name', 'save')).toEqual(['Save']);
    expect(marked('notes.updateMany', 'many')).toEqual(['Many']);
    expect(marked('Is this it?', 'is')).toEqual([]);
    expect(marked('The end', 'e')).toEqual([]);
    expect(marked('ノートを作る', 'ノート')).toEqual(['ノート']);
    expect(marked('notes.create', 'notes.create')).toEqual(['notes', 'create']);
  });
});

describe('colours', () => {
  const kinds = (code, kind) => piecesOf(code, kind).filter((piece) => piece.kind).map(({ text, kind: of }) => `${of} ${text}`);
  it('tell words, calls, texts, numbers and comments apart', () => {
    expect(kinds("const a = await notes.get('x'); // 1 more")).toEqual(['word const', 'word await', 'call get', "text 'x'", 'note // 1 more']);
    expect(kinds('data.if = week1 + 2.5')).toEqual(['number 2.5']);
    expect(kinds('{ default: 1, new: x }')).toEqual(['number 1']);
  });
  it('look into templates', () => {
    expect(kinds('`a ${num(b)} c`')).toEqual(['text `a ${', 'call num', 'text } c`']);
    expect(kinds('`${list.map((x) => `<${x}>`)}`;')).toEqual(['text `${', 'call map', 'text `<${', 'text }>`', 'text }`']);
    expect(piecesOf('`open ${').map(({ text }) => text).join('')).toBe('`open ${');
  });
  it('know JSON and other files', () => {
    expect(kinds('{ "a": "b", "n": 2 }', 'json')).toEqual(['key "a"', 'text "b"', 'key "n"', 'number 2']);
    expect(kinds('node x.mjs # runs it', 'text')).toEqual(['note # runs it']);
  });
});

describe('an example in a module', () => {
  it('knows what it takes from the kit', () => {
    expect(usesOf(entryOf('when.pressed').example)).toContain('when');
    expect(usesOf('when.noteChange((note) => toast(note.title));')).toEqual(['toast', 'when']);
    expect(usesOf("const { notes: found } = await notes.list({ label: 'x' }); // toast")).toEqual(['notes']);
    expect(usesOf('`${num(1)} toast`; a ? first : last')).toEqual(['first', 'last', 'num']);
    expect(wholeOf('toast(1);')).toBe("import { toast } from './kit.js';\n\ntoast(1);");
    expect(wholeOf('let a = 1;')).toBe('let a = 1;');
  });
  it('goes to the end of the code, with one import line', () => {
    expect(withExample('', 'toast(1);')).toEqual({ text: "import { toast } from './kit.js';\n\ntoast(1);\n", line: 3 });
    const { text, line } = withExample("import { data, when } from './kit.js';\n\nwhen.opens(() => {});\n\n", 'when.every(5, () => toast(1));');
    expect(text).toBe("import { data, toast, when } from './kit.js';\n\nwhen.opens(() => {});\n\nwhen.every(5, () => toast(1));\n");
    expect(line).toBe(5);
    expect(text.split('\n')[line - 1]).toMatch(/^when\.every/);
  });
  it('goes only where there is code', () => {
    const project = newProject();
    const screen = Object.values(project.places)[0].screens[0];
    const view = { tab: 'layout', screen };
    expect(targetOf(project, view)).toEqual({ name: screen, text: '' });
    expect(targetOf({ ...project, logic: { [screen]: { use: 'blocks', blocks: {}, text: '' } } }, view)).toBe(null);
    expect(targetOf({ ...project, files: { 'a.js': '1;' } }, { tab: 'logic', screen, logic: 'a.js' })).toEqual({ name: 'a.js', text: '1;' });
    expect(targetOf({ ...project, files: { 'a.css': '' } }, { tab: 'logic', screen, logic: 'a.css' })).toBe(null);
    const put = putExample(project, targetOf(project, view), 'toast(1);');
    expect(put.project.logic[screen].use).toBe('code');
    expect(put.project.logic[screen].text).toContain('toast(1);');
    expect(addImport(put.project.logic[screen].text, 'toast')).toBe(null);
  });
});

describe('what an entry looks like', () => {
  it('has a short name', () => {
    expect(['notes.create', 'part.show', 'part', 'how-it-works', 'when', 'when.pressed', 'onKeys', 'part.value', 'error:no_click', 'parts.button', 'changesTo'].map((id) => nameOf(entryOf(id)))).toEqual([
      'notes.create', 'part().show', 'part', 'How a module works', 'when', 'when.pressed', 'onKeys', 'part().value', 'no_click', 'Button', 'changesTo',
    ]);
    expect(ENTRIES.filter((entry) => /[\n({]/.test(nameOf(entry).replace('()', ''))).map(({ id }) => id)).toEqual([]);
  });
  it('begins with one sentence', () => {
    expect(briefOf('Makes a note. Gives it back.')).toBe('Makes a note.');
    expect(briefOf('ノートを作ります。返します。')).toBe('ノートを作ります。');
    expect(briefOf('A day such as `2026-12-30`, or 2.5 of them.')).toBe('A day such as `2026-12-30`, or 2.5 of them.');
    expect(ENTRIES.filter(({ text }) => briefOf(text).length > 190).map(({ id }) => id)).toEqual([]);
  });
  it('has links and code in its texts', () => {
    expect(inlineOf('See [the limits](limits-calls), `notes.get()` or `title`.')).toEqual([{ text: 'See ' }, { text: 'the limits', to: 'limits-calls' }, { text: ', ' }, { text: 'notes.get()', code: true, to: 'notes.get' }, { text: ' or ' }, { text: 'title', code: true }, { text: '.' }]);
    expect(inlineOf('[`gone`](error:gone)')).toEqual([{ text: 'gone', code: true, to: 'error:gone' }]);
    expect(inlineOf('`data[0]` and `{…}`')).toEqual([{ text: 'data[0]', code: true }, { text: ' and ' }, { text: '{…}', code: true }]);
  });
});
