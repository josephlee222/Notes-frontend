import { describe as suite, expect, it } from 'vitest';
import { b, item, project as water, savedAs, txt, under, words } from '../blocks/testing.js';
import { topBlocks } from '../blocks/edit.js';
import { parse } from '../code/parse.js';
import { TEMPLATES } from '../templates/index.js';
import { turnTo } from '../templates/turn.js';
import { codeOf } from './logic.js';
import * as code from './ownCode.js';
import { clashOf, needsCode, putOwn, startOf, takePart, takesCode, unknownIn } from './own.js';
import { addPlace, addScreen, allParts, findPart, newPart, newProject, partNames, partsOf, putPart, setData, setFile, setFields, setLogic, setPicture, setProps, tidy } from './project.js';
import { problemsOf } from './problems.js';

const templates = Object.fromEntries(await Promise.all(TEMPLATES.map(async ({ id, load }) => [id, await load()])));
const doing = (project, screen, ...tops) => setLogic(project, screen, { use: 'blocks', blocks: savedAs(...tops) });
const written = (project, screen, text) => setLogic(project, screen, { use: 'code', text });
const codeIn = (project, screen = 'main') => codeOf(project, screen).code;
const put = (project, own, options, to) => putOwn(project, own, { screen: 'main', ...to }, { code, ...options });
const blank = newProject();
const errorsOf = (project) => new Set(problemsOf(project).filter(({ level }) => level === 'error').map(({ text }) => text));

suite('taking a part', () => {
  it('takes what a part needs and nothing else', () => {
    const { own, name, brings } = takePart(templates.counter, 'today', { code });
    expect([name, own.name, own.summary, own.author, own.asks]).toEqual(['today', 'today', '', '', []]);
    expect(own.places).toEqual({ page: { screens: ['main'] } });
    expect(own.screens.main.parts).toEqual([findPart(templates.counter, 'today').part]);
    expect(Object.keys(own.logic)).toEqual(['main']);
    expect(topBlocks(own.logic.main.blocks).map(({ fields }) => fields.PART).sort()).toEqual(['add', 'again', 'less']);
    expect(brings).toMatchObject({ parts: 6, blocks: 3, lines: 0, data: ['count'], functions: [], screens: [], files: [], pictures: [], languages: ['ja', 'zh-Hans', 'zh-Hant'], starts: [] });
    for (const project of Object.values(templates)) {
      for (const { name: one } of partsOf(project)) {
        const taken = takePart(project, one, { code });
        expect(taken.own.screens.main.parts.map((part) => part.name)).toEqual([taken.name]);
        // (Each that is there is used: without it something would be missing.)
        expect(taken.brings.data.every((field) => JSON.stringify([taken.own.screens, taken.own.logic, taken.own.files]).includes(field)), one).toBe(true);
      }
    }
  });
  it('goes along with functions, screens, pictures and words', () => {
    let p = setPicture(setPicture(water(), 'cat.webp', 'data:image/webp;base64,AAAA'), 'dog.webp', 'data:image/webp;base64,BBBB');
    p = setPicture(p, 'dice-1.svg', 'data:image/svg+xml,1');
    p = setProps(p, 'read', { text: 'Read {draft}' });
    p = putPart(p, { ...newPart(p, 'picture', { from: 'pictures/dice-{glasses}.svg' }), name: 'die' }, { screen: 'book' });
    p = setFields(p, { words: { ja: { Hello: 'こんにちは', 'Add a glass': '1杯追加', About: '情報' } }, network: ['https://api.example.com', 'https://other.example.com'] });
    p = doing(p, 'main', under(b('when_pressed', { PART: 'add' }), b('run', { NAME: 'add glass' }), b('go', { SCREEN: 'book' })), under(b('when_pressed', { PART: 'cross' }), b('say', { TEXT: words('Gone') })));
    p = doing(p, 'shared', under(b('function', { NAME: 'add glass' }), b('run', { NAME: 'greet' })), under(b('function', { NAME: 'greet' }), b('say', { TEXT: words('Hello') }), b('code', { CODE: "fetch('https://api.example.com/x')" })), under(b('function', { NAME: 'unused' }), b('say', { TEXT: words('Bye') })));
    p = doing(p, 'book', under(b('when_pressed', { PART: 'read' }), b('set_data', { DATA: 'goal', VALUE: b('number', { NUM: 1 }) })));
    const { own, brings } = takePart(p, 'add');
    expect(brings).toMatchObject({ functions: ['addGlass', 'greet'], screens: ['book'], pictures: [{ name: 'dice-1.svg', size: 20 }], languages: ['ja'] });
    expect(brings.data.sort()).toEqual(['draft', 'glasses', 'goal']);
    expect(own.words.ja).toEqual({ Hello: 'こんにちは', 'Add a glass': '1杯追加' });
    expect(own.network).toEqual(['https://api.example.com']);
    // Without the screens it still goes there, and says itself that it can't.
    const without = takePart(p, 'add', { screens: false }).own;
    expect([Object.keys(without.screens), without.data]).toEqual([['main'], {}]);
    expect(codeIn(without)).toContain("go('book')");
    expect(takePart(p, 'list', { screens: false }).own.screens.main.parts[0].props).not.toHaveProperty('opens');
  });
  it('finds the screens that a shared function or a file goes to', () => {
    const there = addScreen(addScreen(water(), 'page', 'Week').project, 'page', 'Month').project;
    const calls = (name) => b('run', { NAME: name });
    let p = doing(there, 'main', under(b('when_pressed', { PART: 'add' }), calls('done')));
    p = doing(p, 'shared', under(b('function', { NAME: 'done' }), b('go', { SCREEN: 'week' })), under(b('function', { NAME: 'next' }), b('code', { CODE: "go('month');" })));
    p = doing(p, 'week', under(b('when_opens'), calls('next')));
    const { own, brings } = takePart(p, 'add');
    expect([brings.screens, brings.functions]).toEqual([['week', 'month'], ['done', 'next']]);
    expect([...errorsOf(put(blank, own).project)]).toEqual([]);
    expect(takePart(p, 'add', { screens: false }).brings).toMatchObject({ screens: [], functions: ['done'] });

    let c = written(there, 'main', "import { when } from './kit.js';\nimport { done } from './shared.js';\n\nwhen.pressed('add', done);\n");
    c = written(c, 'shared', "import { go } from './kit.js';\n\nexport const done = () => go('week');\n");
    c = written(c, 'week', "import { when } from './kit.js';\nimport { next } from './ways.js';\n\nwhen.opens(next);\n");
    c = setFile(c, 'ways.js', "import { go } from './kit.js';\n\nexport const next = () => go('month');\n");
    expect(takePart(c, 'add', { code }).brings).toMatchObject({ screens: ['week', 'month'], functions: ['done'], files: ['ways.js'] });
  });
  it('leads back to where it is put', () => {
    let p = doing(water(), 'book', under(b('when_pressed', { PART: 'read' }), b('go', { SCREEN: 'main' })));
    p = doing(p, 'main', under(b('when_pressed', { PART: 'add' }), b('go', { SCREEN: 'book' })));
    const { own } = takePart(p, 'read');
    expect(own.screens).toHaveProperty('main2');
    expect([codeIn(own), codeIn(own, 'main2')]).toEqual([expect.stringContaining("go('main2')"), expect.stringContaining("go('main')")]);
    const { project } = put(addScreen(blank, 'page', 'Today').project, own, {}, { screen: 'today' });
    expect(Object.keys(project.screens)).toEqual(['main', 'today', 'main2']);
    expect(codeIn(project, 'main2')).toContain("go('today')");
  });
  it('takes the list for what is drawn in it', () => {
    const p = doing(water(), 'main', under(b('when_pressed', { PART: 'cross' }), b('say', { TEXT: item() })), under(b('when_pressed', { PART: 'remove' }), b('say', { TEXT: txt('Gone') })));
    expect(takePart(p, 'done')).toMatchObject({ name: 'list', wider: 'books' }); // (it shows {title})
    expect(takePart(p, 'cross')).toMatchObject({ name: 'shopping', wider: 'tags' }); // (what it does is about the thing)
    expect(takePart(p, 'remove')).toMatchObject({ name: 'remove', wider: null });
    const inCode = written(p, 'main', "import { toast, when } from './kit.js';\n\nwhen.pressed('remove', (book) => toast(book.title));\n");
    expect(takePart(inCode, 'remove', { code })).toMatchObject({ name: 'list', wider: 'books' });
    expect(takePart(written(p, 'main', "import { toast, when } from './kit.js';\n\nwhen.edited('done', (value) => toast(value));\n"), 'remove', { code }).wider).toBe(null);
    // In a list in a list it is the one whose things are meant.
    const deep = (text) => putPart(p, { type: 'list', name: 'inner', props: { items: 'tags' }, parts: [{ type: 'text', name: 'tag', props: { text } }] }, { screen: 'main', inside: 'list' });
    expect([takePart(deep('{item}'), 'tag').name, takePart(deep('{item} {title}'), 'tag').name]).toEqual(['inner', 'list']);
    expect(takePart(templates.reading, 'starsField')).toMatchObject({ name: 'starsField', needs: 'given' });
    expect(takePart(templates.notestats, 'locked', { code }).needs).toBe('note');
  });
  it('says what stays', () => {
    const { stays, around } = takePart(templates.quicknote, 'saveOnly');
    expect([stays, around]).toEqual([['titleField'], 'paper']);
    expect(takePart(templates.quicknote, 'paper')).toMatchObject({ stays: [], around: null });
    expect(takePart(templates.picker, 'pickOne')).toMatchObject({ stays: ['newField', 'caption'], around: null });
  });
  it('asks about what else the screen does', () => {
    const p = doing(
      water(), 'main',
      under(b('when_pressed', { PART: 'add' }), b('change_data', { DATA: 'glasses', BY: b('number', { NUM: 1 }) })),
      under(b('when_changes', { DATA: 'glasses' }), b('say', { TEXT: txt('More') })),
      under(b('when_opens'), b('say', { TEXT: words('{glasses} of {goal}') })),
      under(b('when_changes', { DATA: 'day' }), b('say', { TEXT: txt('Another day') })),
    );
    const { also, own } = takePart(p, 'add');
    expect(also.map(({ block, on }) => [block.type, on])).toEqual([['when_changes', true], ['when_opens', false]]);
    expect(topBlocks(own.logic.main.blocks)).toHaveLength(2);
    const none = takePart(p, 'add', { also: [] });
    expect([topBlocks(none.own.logic.main.blocks).length, none.also.length]).toEqual([1, 2]);
    const all = takePart(p, 'add', { also: also.map(({ id }) => id) });
    expect([topBlocks(all.own.logic.main.blocks).length, all.brings.data]).toEqual([3, ['glasses', 'goal']]);
  });
  it('takes all data for what does something with all of it', () => {
    const { also, own } = takePart(templates.notestats, 'headingsCard', { code });
    expect([also.map(({ block, on }) => [block.type, on]), Object.keys(own.data)]).toEqual([[['when_note_change', false]], ['headings']]);
    const all = takePart(templates.notestats, 'headingsCard', { code, also: [also[0].id] });
    expect(all).toMatchObject({ needs: 'note', own: { data: templates.notestats.data }, brings: { files: ['stats.js'] } });
  });
  it('leaves out what the data starts with', () => {
    const { own, brings } = takePart(templates.picker, 'pickOne', { start: false });
    expect([own.data.choices.start, own.data.picked.start]).toEqual([[], '']);
    expect(brings.starts[0]).toEqual({ name: 'choices', words: ['Pizza', 'Noodles', 'Curry'], more: 1 });
    expect(takePart(water(), 'list', { start: false }).own.data.books).toMatchObject({ start: [], fields: { title: { kind: 'text' } } });
    expect(startOf(water().data.books)).toEqual({ words: ['Snow Country', 'Kitchen'], more: 0 });
    expect(startOf({ kind: 'number', start: 8 }).words).toEqual([]);
  });
  it('takes only how it looks where the code has a mistake', () => {
    const p = written(water(), 'main', "when.pressed('add', () => {");
    expect(takePart(p, 'add', { code })).toMatchObject({ unread: ['main'], own: { logic: {} } });
    expect(takePart(written(p, 'shared', 'export function'), 'cross', { code }).unread).toEqual(['main', 'shared']);
    expect([takesCode(p), takesCode(water())]).toEqual([true, false]);
  });
});

suite('putting it into another module', () => {
  it('every part of every template goes into every template', () => {
    const into = Object.values(templates).flatMap((one) => ['en', 'ja'].map((language) => turnTo(one, language)));
    const errors = new Map([...into, ...Object.values(templates)].map((project) => [project, errorsOf(project)]));
    const read = new Map();
    const reads = (text) => read.get(text) ?? read.set(text, !parse(text).error).get(text);
    for (const [id, from] of Object.entries(templates)) {
      for (const part of partsOf(from)) {
        const { own, stays, needs } = takePart(from, part.name, { code });
        // (What shows something of what was opened misses its fields where a thing of another list is open, and the maker says which.)
        const isSaid = (text) => stays.some((one) => text.includes(`“${one}”`)) || (needs === 'given' && /is not one of its fields/.test(text));
        expect(JSON.stringify(tidy(own))).toBe(JSON.stringify(own)); // (is one that tidy leaves as it is)
        for (const project of into) {
          const where = `${part.name} of ${id} in ${project.name}`;
          const { project: now, name } = putOwn(project, own, { screen: Object.keys(project.screens).at(-1) }, { code });
          const names = partNames(now);
          expect(new Set(names).size, where).toBe(names.length);
          expect(names.length, where).toBe(partNames(project).length + partNames(own).length);
          expect(findPart(now, name).screen).toBe(Object.keys(project.screens).at(-1));
          for (const screen of [...Object.keys(now.screens), 'shared']) expect(reads(codeIn(now, screen)), `${screen}: ${where}`).toBe(true);
          if (project.language !== 'en') continue;
          expect(JSON.stringify(tidy(now)), where).toBe(JSON.stringify(now));
          const more = [...errorsOf(now)].filter((text) => !errors.get(project).has(text) && !errors.get(from).has(text) && !isSaid(text));
          expect(more, where).toEqual([]);
        }
      }
    }
  });
  it('joins data or keeps it apart', () => {
    const { own } = takePart(templates.counter, 'today');
    const p = setFields(blank, { data: { count: { kind: 'number', keep: 'person', start: 5 } } });
    expect(clashOf(p, own, { screen: 'main' })).toEqual([{ name: 'count', same: true }]);
    const apart = put(p, own).project;
    expect(apart.data).toMatchObject({ count: { start: 5 }, count2: { kind: 'number', start: 0 } });
    expect(codeIn(apart)).toMatch(/data\.count2/);
    expect(codeIn(apart)).not.toMatch(/data\.count\b/);
    const joined = put(p, own, { join: true }).project;
    expect([joined.data, codeIn(joined)]).toEqual([p.data, codeIn(own)]);
    // What is of another kind can't be joined, whatever one says.
    const other = setData(p, 'count', { kind: 'text', start: '' });
    expect(clashOf(other, own, { screen: 'main' })).toEqual([{ name: 'count', same: false }]);
    expect(Object.keys(put(other, own, { join: true }).project.data)).toEqual(['count', 'count2']);
    // Lists of things get the fields that are missing.
    const books = { books: { kind: 'records', keep: 'person', start: [], fields: { title: { kind: 'text' }, year: { kind: 'number' } } } };
    const list = takePart(water(), 'list', { screens: false }).own;
    expect(Object.keys(put(setFields(blank, { data: books }), list, { join: true }).project.data.books.fields).sort()).toEqual(['done', 'pages', 'title', 'year']);
    expect(clashOf(setFields(blank, { data: { books: { ...books.books, fields: { title: { kind: 'number' } } } } }), list, { screen: 'main' })[0].same).toBe(false);
    expect(clashOf(blank, own, { screen: 'main' })).toEqual([]);
  });
  it('is not taken for a field of the list that it is put into', () => {
    let p = setFields(blank, { data: { title: { kind: 'text', keep: 'person', start: 'x' } } });
    p = putPart(p, { type: 'text', name: 'says', props: { text: '{title}' } }, { screen: 'main' });
    const { project, name } = put(water(), takePart(p, 'says').own, { join: true }, { inside: 'list' });
    expect(findPart(project, name).part.props.text).toBe('{title2}');
    // Data that is here by that name can't be used there either, which is said before.
    const both = setFields(water(), { data: { ...water().data, title: p.data.title } });
    const { own } = takePart(p, 'says');
    expect([{ inside: 'list' }, {}].map((to) => clashOf(both, own, { screen: 'main', ...to }))).toEqual([[{ name: 'title', same: false }], [{ name: 'title', same: true }]]);
    expect(Object.keys(put(both, own, { join: true }, { inside: 'list' }).project.data).filter((one) => one.startsWith('title'))).toEqual(['title', 'title2']);
  });
  it("the same function isn't there twice", () => {
    const say = (text) => under(b('function', { NAME: 'greet' }), b('say', { TEXT: words(text) }));
    const from = (text) => doing(doing(water(), 'shared', say(text)), 'main', under(b('when_pressed', { PART: 'add' }), b('run', { NAME: 'greet' }), b('code', { CODE: "greet(); log({ greet: 'greet', a: b ? greet : 1 });" })));
    const { own } = takePart(from('Hello'), 'add');
    const same = put(put(blank, own).project, own).project;
    expect(codeIn(same, 'shared').match(/function/g)).toHaveLength(1);
    expect(topBlocks(same.logic.main.blocks).map(({ fields }) => fields.PART)).toEqual(['add', 'add2']);
    const other = put(put(blank, takePart(from('Bye'), 'add').own).project, own).project;
    expect(codeIn(other, 'shared').match(/function \w+/g)).toEqual(['function greet', 'function greet2']);
    expect(codeIn(other)).toContain("  greet2();\n  greet2(); log({ greet: 'greet', a: b ? greet2 : 1 });");
    expect([...errorsOf(other)]).toEqual([]);
    // And one of the screen can't be called like one of those.
    const mine = takePart(doing(from('Hi'), 'main', say('Mine'), under(b('when_pressed', { PART: 'add' }), b('run', { NAME: 'greet' }))), 'add').own;
    const both = put(other, mine).project;
    expect(codeIn(both)).toContain('function greet3()');
    expect([...errorsOf(both)]).toEqual([]);
  });
  it('blocks go to a free place, each with an id of its own', () => {
    const { own } = takePart(templates.counter, 'today');
    const twice = put(put(templates.counter, own).project, own).project;
    const tops = topBlocks(twice.logic.main.blocks);
    expect(new Set(tops.map(({ id }) => id)).size).toBe(tops.length);
    expect(new Set(tops.map(({ x, y }) => `${x} ${y}`)).size).toBe(tops.length);
  });
  it('what is kept in the note is kept for the person elsewhere', () => {
    const { own } = takePart(templates.counter, 'top');
    expect(own.data.tally.keep).toBe('block');
    expect(put(blank, own).project.data.tally.keep).toBe('person');
    const inNote = addPlace(blank, 'block');
    expect(put(inNote, own, {}, { screen: inNote.places.block.screens[0] }).project.data.tally.keep).toBe('block');
  });
  it('is in the language of the module', () => {
    const { own } = takePart(templates.counter, 'today');
    const words = own.words.ja;
    const { project } = put(turnTo(templates.habit, 'ja'), own);
    const texts = allParts(project.screens.main.parts).map(({ props }) => props.text);
    for (const [text, word] of Object.entries(words)) if (texts.includes(word)) expect(project.words.en[word]).toBe(text);
    expect(project.words['zh-Hans']).toMatchObject({ ...turnTo(templates.habit, 'ja').words['zh-Hans'] });
    // One that doesn't have it comes as it is, which is right in its own language.
    const plain = setFields(takePart(putPart(blank, { type: 'text', name: 'hello', props: { text: 'Hello' } }, { screen: 'main' }), 'hello').own, { languages: [] });
    expect(put(newProject({ language: 'ja', languages: ['en'] }), plain).project.words).toEqual({ en: { Hello: 'Hello' } });
  });
  it('pictures and files are there once, or under another name', () => {
    const [one, other] = ['data:image/svg+xml,1', 'data:image/svg+xml,2'];
    let p = setPicture(setPicture(water(), 'cat.webp', one), 'die-3.svg', one);
    p = putPart(putPart(p, { type: 'picture', name: 'cat', props: { from: 'pictures/cat.webp' } }, { screen: 'main' }), { type: 'picture', name: 'die', props: { from: 'pictures/die-{glasses}.svg' } }, { screen: 'main' });
    const cat = takePart(p, 'cat').own;
    expect(Object.keys(cat.pictures)).toEqual(['cat.webp']);
    expect(Object.keys(put(setPicture(blank, 'cat.webp', one), cat).project.pictures)).toEqual(['cat.webp']);
    const two = put(setPicture(blank, 'cat.webp', other), cat).project;
    expect([two.pictures, two.screens.main.parts.at(-1).props.from]).toEqual([{ 'cat.webp': other, 'cat2.webp': one }, 'pictures/cat2.webp']);
    const dice = put(setPicture(blank, 'die-3.svg', other), takePart(p, 'die').own).project;
    expect([dice.pictures, dice.screens.main.parts.at(-1).props.from]).toEqual([{ 'die-3.svg': other, 'p2-die-3.svg': one }, 'pictures/p2-die-{glasses}.svg']);
    // Where there is no room they stay out.
    const none = putOwn(blank, cat, { screen: 'main' }, { room: 5 });
    expect([none.project.pictures, none.left.pictures]).toEqual([{}, ['cat.webp']]);

    const uses = written(setFile(setFile(water(), 'week.js', 'export const week = 7;\n'), 'more.css', 'p{}'), 'main', "import { toast, when } from './kit.js';\nimport { week } from './week.js';\n\nwhen.pressed('add', () => toast(week));\n");
    const { own, brings } = takePart(uses, 'add', { code });
    expect([brings.files, brings.styles, brings.lines]).toEqual([['week.js'], true, 1]);
    expect(Object.keys(put(setFile(blank, 'week.js', 'export const week = 7;\n'), own).project.files)).toEqual(['week.js']);
    const next = put(setFile(blank, 'week.js', 'export const week = 5;\n'), own).project;
    expect([Object.keys(next.files).sort(), codeIn(next)]).toEqual([['week.js', 'week2.js'], expect.stringContaining("from './week2.js'")]);
    expect(Object.keys(put(addScreen(blank, 'page', 'Week').project, own).project.files)).toEqual(['week2.js']);
  });
  it('knows when it needs to read code', () => {
    const blocks = takePart(templates.counter, 'today').own;
    const coded = takePart(templates.notestats, 'copy', { code }).own;
    const at = { screen: 'main' };
    expect([needsCode(blank, blocks, at), needsCode(templates.habit, blocks, at), needsCode(written(blank, 'main', 'let a;'), blocks, at), needsCode(blank, coded, at)]).toEqual([false, false, true, true]);
    expect(needsCode(written(blank, 'shared', 'export const a = 1;'), blocks, at)).toBe(false);
  });
  it('what can only be in one kind of part is a column elsewhere', () => {
    const tabs = putPart(blank, newPart(blank, 'tabs'), { screen: 'main' });
    const shape = (parts) => parts.map(({ type, name, parts: inner }) => [type, name, ...(inner?.length ? [shape(inner)] : [])]);
    const [{ name, parts: [first] }] = tabs.screens.main.parts;
    expect(shape(takePart(tabs, first.name).own.screens.main.parts)).toEqual([['column', first.name]]);
    // Tabs beside tabs: each has its own, and a part that is put to them goes into the one that shows.
    const two = put(tabs, takePart(tabs, name).own).project;
    expect(shape(two.screens.main.parts)).toEqual([['tabs', 'tabs', [['tab', 'tab'], ['tab', 'tab2']]], ['tabs', 'tabs2', [['tab', 'tab3'], ['tab', 'tab4']]]]);
    expect(findPart(put(tabs, takePart(templates.counter, 'today', { code }).own, {}, { inside: name }).project, 'today').path.map((part) => part.name)).toEqual([name, first.name]);
  });
  it('unknown parts are counted', () => {
    const raw = { screens: { main: { parts: [{ type: 'column', parts: [{ type: 'hologram', parts: [{ type: 'text' }] }, { type: 'text' }] }] } }, logic: { main: { blocks: { blocks: { blocks: [{ type: 'when_pressed', next: { block: { type: 'teleport', inputs: { A: { block: { type: 'text' } } } } } }] } } } } };
    expect(unknownIn(raw)).toEqual({ root: false, parts: 1, blocks: 1 });
    expect(unknownIn({ screens: { main: { parts: [{ type: 'hologram' }] } } })).toEqual({ root: true, parts: 1, blocks: 0 });
    expect([unknownIn(null), unknownIn({ screens: 3, logic: 'x' })]).toEqual([{ root: false, parts: 0, blocks: 0 }, { root: false, parts: 0, blocks: 0 }]);
    expect(putOwn(blank, tidy({ ...raw, screens: { main: { parts: [{ type: 'hologram' }] } } }), { screen: 'main' })).toMatchObject({ project: blank, name: null });
  });
});
