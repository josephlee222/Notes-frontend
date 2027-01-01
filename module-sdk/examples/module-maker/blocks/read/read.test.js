// @vitest-environment jsdom
// Code becomes blocks, and the blocks become the same code again: for every block, for the templates, and for the ways in which others write.
import * as Blockly from 'blockly/core';
import { describe, expect, it } from 'vitest';
import { codeOf } from '../../model/logic.js';
import { addData, setLogic } from '../../model/project.js';
import { TEMPLATES } from '../../templates/index.js';
import { argsOf, BLOCKS } from '../catalogue.js';
import { allBlocks, topBlocks } from '../edit.js';
import { defineBlocks } from '../editor/define.js';
import { setWorld } from '../editor/world.js';
import { codeFrom, readBlocks } from '../generate.js';
import { b, data_, item, n, project, savedAs, under } from '../testing.js';
import { newBlock } from '../toolbox.js';
import { blocksFrom, sameCode, withBlocks } from './index.js';
import { choicesOf } from './madeUp.js';
import { whyText } from './why.js';

const P = addData(addData(project(), 'since', { kind: 'number', start: 0 }).project, 'before', { kind: 'records', fields: {}, start: [] }).project;
const at = { project: P, name: 'main' };
const KIT = "import { addDays, ask, choose, confirm, copyText, count, data, empty, floor, given, go, join, lastOf, max, min, newId, note, notes, now, part, pick, reset, sum, t, tn, toast, today, trim, ui, when } from './kit.js';\n";
const made = (code, more) => blocksFrom(KIT + code, { ...at, ...more });
const typesIn = (saved) => topBlocks(saved).flatMap(allBlocks).map((block) => block.type);
/** What a handler for "remove", a button in the list of books, is as blocks: the types, with what stays code in it. */
const inList = (lines, more) => {
  const { blocks, why } = made(`when.pressed('remove', async (item, index) => {\n${lines}\n});`, more);
  return blocks ? topBlocks(blocks).flatMap(allBlocks).slice(1).map(({ type, fields }) => (type.startsWith('code') ? `‹${fields.CODE}›` : type)).join(' ') : why;
};
const body = (lines) => made(`when.pressed('remove', async (item, index) => {\n${lines}\n});`).back.split('\n').slice(3, -2).map((line) => line.slice(2)).join('\n');

describe('every block', () => {
  const own = under(b('function', { NAME: 'help', IN0: 'much' }, { extraState: { inputs: 1 } }), b('give_back', { VALUE: item('much') }));
  const inner = [b('change_data', { DATA: 'glasses', BY: n(2) })];
  const MORE = { run: { fields: { NAME: 'help' }, extraState: { inputs: ['much'] } }, result: { fields: { NAME: 'help' }, extraState: { inputs: ['much'] } }, if: { extraState: { elseif: 1, else: true } } };
  // What is said as well by another block, which is what comes back.
  const ALIKE = { sum: 'maths', day: 'text', count_up: 'repeat', is_number: 'compare', of_number: 'number', is_empty: 'compare', join: 'text', note_get: 'field', code: 'text', code_value: 'code_value' };
  for (const block of BLOCKS) {
    it(block.type, () => {
      for (const fields of choicesOf(block)) {
        const { fields: more, ...rest } = MORE[block.type] || {};
        const one = newBlock(block.type, at, { ...rest, fields: { ...more, ...fields } });
        for (const a of argsOf(block)) {
          if (a.pick === 'part') one.fields[a.field] ||= 'remove';
          if (a.body) one.inputs = { ...one.inputs, [a.body]: { block: inner[0] } };
          else if (a.is === 'yesno' && !one.inputs?.[a.input]) one.inputs = { ...one.inputs, [a.input]: { block: data_('loud') } };
        }
        if (block.type === 'if') Object.assign(one.inputs, { IF1: { block: b('not', { A: data_('loud') }) }, DO1: { block: inner[0] }, ELSE: { block: inner[0] } });
        const pressed = (...blocks) => under(b('when_pressed', { PART: 'remove' }), ...blocks);
        const around = { leave_loop: (it) => b('repeat', { N: n(3), DO: [it] }), went_wrong: (it) => b('try', { DO: [b('back')], ELSE: [b('log', { VALUE: it })] }), give_back: () => b('back') }[block.type];
        const top = block.is === 'when' ? under(one, b('back')) : pressed(around ? around(one) : block.is === 'value' ? b('log', { VALUE: one }) : one);
        const { code } = codeFrom(savedAs(own, ...(block.type === 'function' ? [] : [top])), at);
        const { blocks, left, back } = blocksFrom(code, at);
        expect(left.length, code).toBe(block.type === 'code_value' ? 1 : 0);
        if (!ALIKE[block.type]) expect(back).toBe(code);
        expect(sameCode(code, back, at), back).toBe(true);
        const types = typesIn(blocks);
        expect(types.includes(block.type) || types.includes(ALIKE[block.type]), `${types}`).toBe(true);
      }
    });
  }
});

describe('the templates', () => {
  it.each(TEMPLATES)('$name', async ({ load }) => {
    const p = await load();
    for (const name of Object.keys(p.logic)) {
      const { code } = codeOf(p, name);
      if (!code.trim()) continue;
      const { left, back, why, given } = blocksFrom(code, { project: p, name });
      // (Some of the code in a file of its own: blocks can't ask for that.)
      if (why) expect([why, given]).toEqual(['import', { file: './stats.js' }]);
      else {
        expect(back).toBe(code);
        expect(left).toEqual([]);
      }
    }
  });
});

describe('what others write', () => {
  it.each([
    ['one thing out of a list', "data.books = data.books.filter((book) => book.id !== item.id);", 'remove_thing name'],
    ['the one at a place', 'data.books.splice(index, 1);', 'remove_at maths name number'],
    ['to add with what is there', "data.books = [...data.books, { title: trim(data.draft), pages: 0, done: false }];", 'add_thing change_case data'],
    ['one that has an id of its own', "data.books.push({ id: newId(), title: 'Momo' });", 'add_thing text'],
    ['a value one more', 'data.glasses = data.glasses + 1;', 'change_data number'],
    ['one less, in short', 'data.glasses--;', 'change_data number'],
    ['yes and no', 'item.done = !item.done;', 'switch_field name'],
    ['to go through a list with a function', 'data.books.forEach((book) => { book.done = true; });', 'for_each data set_field name yes_no'],
    ['to go through a list by numbers', 'for (let i = 0; i < data.books.length; i++) { const book = data.books[i]; book.done = true; }', 'for_each data set_field name yes_no'],
    ['to do something some times', 'for (let i = 0; i < 3; i++) data.week.push(0);', 'repeat number add_value number'],
    ['to ask, and to stop without an answer', "const name = await ask('Its name?', { value: item.title });\nif (!name) return;\nitem.title = name;\ntoast('Saved');", 'ask_text words field name set_field name name say words'],
    ['to let choose, and to ask for each', "const what = await choose('What?', ['Read', 'Delete']);\nif (what === 'Read') {\n  item.done = true;\n} else if (what === 'Delete') {\n  reset('draft');\n}", 'choose words list words words if compare name text set_field name yes_no compare name text reset'],
    ['to ask whether', "if (!(await confirm('Sure?', { ok: 'Delete', danger: true }))) return;\ndata.books = [];", 'if not ask_yes words words stop set_data list'],
    ['the first that fits', "const next = data.books.find((book) => !book.done);\nif (next) next.pages += 10;", 'remember find data yes_no if name change_field name number'],
    ['whether all are', "if (data.books.every((book) => book.done)) toast('All!');", 'if is_empty where data yes_no say words'],
    ['how many are', 'data.glasses = data.books.filter((book) => book.done).length;', 'set_data count where data yes_no'],
    ['the sum of them', 'data.glasses = data.books.reduce((all, book) => all + book.pages, 0);', 'set_data total_of data'],
    ['this or that', "data.draft = data.glasses >= data.goal ? 'Done' : 'Go on';", 'set_data either text text compare data data'],
    ['how long it is since', 'data.glasses = Math.floor((now() - data.since) / 1000);', 'set_data since data'],
    ['a text with something in it', 'data.draft = `${item.title}!`;', 'set_data join field name text'],
    ['a note of its own', "const mine = await notes.create({ title: 'My books', content: data.draft, tags: ['Books'] });\nawait ui.openNote(mine.id);", 'note_new text data text'],
    ['to write in the note beside', "await notes.change(note(), (one) => ({ content: [one.content, data.draft].filter(Boolean).join('\\n') }));", 'note_append data note_beside'],
    ['to wait', "await new Promise((done) => setTimeout(done, 500));\ntoast('Now');", 'wait number say words'],
    ['to try', "try {\n  reset('draft');\n} catch (e) {\n  console.error(e);\n}", 'try reset'],
    ['several fields at once', "Object.assign(item, { title: 'A', pages: 3 });", 'set_field name text set_field name number'],
    ['several properties at once', "part('title').set({ label: 'A', hint: 'B' });", 'set_prop text set_prop text'],
  ])('%s', (_, lines, types) => expect(inList(lines)).toBe(types));

  it('keeps only what blocks can not say as code', () => {
    expect(inList('data.draft = item.title.padStart(5);\ndata.glasses = 1;')).toBe('set_data ‹item.title.padStart(5)› set_data number');
    expect(inList('const { length } = data.draft.match(/a/g) || [];\ndata.glasses = length;')).toBe('remember field ‹data.draft.match(/a/g) || []› set_data name');
    expect(inList("switch (data.draft) {\n  case 'a': data.glasses = 1; break;\n  default: data.glasses = 2;\n}\ntoast('Done');")).toBe("‹switch (data.draft) {\n  case 'a': data.glasses = 1; break;\n  default: data.glasses = 2;\n}› say words");
    expect(inList("item.title += '!';\nlet word = '';\nfor (const one of data.week) if (one > 3) word = `${word}${one.toFixed(1)}`;\ndata.draft = word;")).toBe('set_field name join field name text remember text for_each data if compare name number remember join name ‹one.toFixed(1)› set_data name');
  });
  it('makes a name that code changes one that can change', () => {
    const code = body('let total = 0;\n[1, 2].map((one) => { total += one; });\ndata.glasses = total;');
    expect(code).toMatch(/^let total = 0;/);
    expect(code).toMatch(/data\.glasses = total;$/);
  });
  it('knows what has to be the same, and what is only more careful', () => {
    // (A list that changes while it is gone through, with and without a copy of it, isn't the same.)
    expect(inList('for (const book of data.books) { if (book.done) data.books.push({ title: book.title }); }')).toMatch(/^‹for/);
    expect(inList('for (const book of [...data.books]) { if (book.done) data.books.push({ title: book.title }); }')).toBe('for_each data if field name add_thing field name');
    // (Under another name the list as it was is still known: adding to it in place would change that, too.)
    expect(inList("const was = data.week;\ndata.week = [...data.week, 1];\ntoast('Added', { undo: () => { data.week = was; } });")).toBe('remember data set_data ‹[...data.week, 1]› say_undo words set_data name');
    // (Capitals matter to one of them.)
    expect(inList("data.loud = data.draft.includes('A');")).toBe("set_data ‹data.draft.includes('A')›");
    expect(inList("data.loud = data.tags.includes('A');")).toBe('set_data contains data text');
  });
});

describe('names', () => {
  it('of what a handler gets are those that blocks have', () => {
    expect(made("when.pressed('remove', (book, i) => { data.glasses = i; go('book', book); });").back).toContain("when.pressed('remove', (item, index) => {\n  data.glasses = index;\n  go('book', item);");
    expect(made("when.pressed('remove', ({ id, title }) => { data.draft = title; data.books = data.books.filter((one) => one.id !== id); });").back).toContain('data.draft = item.title;\n  data.books = data.books.filter((one) => one.id !== item.id);');
    expect(made("when.opens('main', (book) => { data.draft = book.title; });").back).toContain("when.opens('main', () => {\n  data.draft = given()?.title;");
    expect(made("when.newDay((day) => { data.draft = day; data.day = day; });").back).toContain('data.draft = today();\n  data.day = today();');
    expect(made("when.pressed('add', save);\nfunction save() { reset('draft'); }").back).toContain("when.pressed('add', () => {\n  save();\n});");
  });
  it('of what code gets may be given another value, and be anything', () => {
    const main = (code) => made(code).back;
    expect(main("when.pressed('remove', (item) => { item = item.title; data.draft = item; });")).toContain("when.pressed('remove', (item) => {\n  let item2 = item;\n  item2 = item2.title;\n  data.draft = item2;\n});");
    expect(main("when.pressed('remove', ({ item = {} }, index = 2) => { item = item.title; data.draft = item; data.glasses = index; });")).toContain('  let { item: item2 = {} } = item; const index2 = index === undefined ? 2 : index; item2 = item2.title;\n');
    expect(main("when.pressed('remove', ([item]) => { data.draft = item; });")).toContain('  const item2 = item[0];\n');
    expect(main("function first({ item, title }) { title = title || item; return title; }")).toMatch(/ item2 = value1\.item;\n {2}let title = value1\.title;\n {2}title = .*item2/);
    expect(main("const MOST = 8;\nfunction first(many = MOST) { return many; }")).toContain('(value1 === undefined) ? 8 : value1;');
  });
  it('that are taken are others, everywhere', () => {
    const { back } = made("when.pressed('add', () => { const data2 = 1; const reset2 = data2; const item = 3; const index = item; data.glasses = reset2 + item + index; });");
    expect(back).toMatch(/const item2 = 3;\n {2}const index2 = item2;\n {2}data\.glasses = .*item2.*index2/);
  });
  it('of what is always the same go to where it is used', () => {
    const { blocks, back } = made("const MOST = 8;\nconst MOODS = ['good', 'bad'];\nwhen.pressed('add', () => { if (data.glasses < MOST) data.draft = pick(MOODS); });");
    expect(typesIn(blocks)).toEqual(['when_pressed', 'remember', 'list', 'text', 'text', 'if', 'compare', 'data', 'number', 'set_data', 'one_of', 'name']);
    expect(back).toContain("const MOODS = ['good', 'bad'];\n  if (data.glasses < 8) data.draft = pick(MOODS);");
  });
  it('in words say the same as before, or become what they stood for', () => {
    expect(body("toast('{title} is gone', { title: item.title });")).toBe("toast('{title} is gone', { item });");
    expect(body("toast('{name} is gone', { name: item.title });")).toBe("toast('{item.title} is gone', { item });");
    expect(body("toast('{n} of {m}', { n: data.glasses, m: data.goal * 2 });")).toBe("toast('{glasses} of {goal * 2}');");
    expect(body("const total = data.books.length;\ntoast('{total} books', { total });")).toBe("const total = data.books.length;\ntoast('{total} books', { total });");
    expect(body("toast('{n} books', { n: data.books.filter((one) => one.title.includes('a')).length });")).toBe("const n = data.books.filter((one) => one.title.includes('a')).length;\ntoast('{n} books', { n });");
    expect(body("toast(tn(data.glasses, '{n} glass', '{n} glasses'));")).toBe("toast(tn(data.glasses, '{n} glass', '{n} glasses'));");
  });
});

describe('comments', () => {
  const code = `// For the button.
when.pressed('add', () => {
  // One more glass.
  // It is counted.
  data.glasses += 1;
  if (data.glasses === data.goal) {
    toast('Done'); // (only once)
    // Nothing more.
  }
  /* A new word
   * for tomorrow. */
  reset('draft');
});
`;
  it('go along with the blocks that they are about', () => {
    const { blocks, back } = made(code);
    const all = topBlocks(blocks).flatMap(allBlocks).filter((block) => block.icons).map(({ type, icons }) => [type, icons.comment.text]);
    expect(all).toEqual([['when_pressed', 'For the button.'], ['change_data', 'One more glass.\nIt is counted.'], ['say', '(only once)\nNothing more.'], ['reset', 'A new word\nfor tomorrow.']]);
    expect(back.match(/\/\/ .*/g)).toEqual(['// For the button.', '// One more glass.', '// It is counted.', '// (only once)', '// Nothing more.', '// A new word', '// for tomorrow.']);
  });
  it('in what stays code are there once', () => {
    const { back, blocks } = made("when.pressed('add', () => {\n  label: for (;;) {\n    // Out of it.\n    break label;\n  }\n});");
    expect(back.match(/Out of it/g)).toHaveLength(1);
    expect(JSON.stringify(blocks)).not.toContain('icons');
  });
});

describe('files that can not be blocks', () => {
  const why = (code) => {
    const { blocks, ...is } = blocksFrom(code, at);
    expect(blocks).toBe(null);
    return whyText(is);
  };
  it('say why, and where', () => {
    expect(why("import { a } from './week.js';\na();")).toBe('Line 1: blocks can\'t import “./week.js”.');
    expect(why("import { data } from './kit.js';\n\ndata.glasses = 1;")).toBe('Line 3: blocks begin with “when …” or a function.');
    expect(why("let timer = null;\nwhen.pressed('add', () => { timer = 1; });")).toBe('Line 1: blocks begin with “when …” or a function.');
    expect(why("when.pressed('add', () => {\n  if (\n});")).toBe('Fix the mistake in line 3 first.');
    // (The button is in no list, so nothing comes with it.)
    expect(why("import { toast, when } from './kit.js';\nwhen.opens('book', () => toast('Hello'));")).toBe('Line 2: this belongs to the screen “book”.');
    expect(why("import { toast, when } from './kit.js';\nwhen.every(0.5, () => toast('Hello'));")).toBe('Line 2: there is no block for this “when …”.');
    expect(why("import { data, when } from './kit.js';\nwhen.pressed('add', (item) => { data.draft = item.title; });")).toBe("Line 2: blocks can't use what this is given.");
  });
});

describe('a whole project', () => {
  const code = (text) => ({ use: 'code', blocks: null, text });
  let p = setLogic(P, 'shared', code("import { data, sum } from './kit.js';\nexport async function pages(list) { return sum(list, 'pages'); }\n"));
  p = setLogic(p, 'main', code(`${KIT}import { pages } from './shared.js';\nwhen.pressed('remove', async (one) => {\n  data.glasses = await pages(data.books);\n  toast('{name} is gone', { name: one.title });\n  data.draft = one.title.padEnd(3);\n});\n`));
  p = setLogic(p, 'book', code("import { x } from './week.js';\nwhen.pressed('read', () => x());\n"));
  p = { ...p, words: { ja: { '{name} is gone': '{name}は削除されました', Add: '追加' } } };
  it('becomes blocks where it can, the shared functions first', () => {
    const { project: now, things, asCode, left } = withBlocks(p);
    expect(Object.entries(now.logic).map(([name, { use }]) => [name, use])).toEqual([['shared', 'blocks'], ['main', 'blocks'], ['book', 'code']]);
    expect([things, asCode]).toEqual([3, 2]);
    expect(left).toEqual([{ name: 'main', line: 6, text: 'item.title.padEnd(3)' }, { name: 'book', line: 1, text: "import { x } from './week.js';", why: 'Line 1: blocks can\'t import “./week.js”.' }]);
    expect(codeOf(now, 'main').code).toContain('data.glasses = number(pages(data.books));');
    expect(typesIn(now.logic.main.blocks)).toContain('result');
  });
  it('keeps the translations of words that a block says in another way', () => {
    expect(withBlocks(p).project.words.ja).toEqual({ '{item.title} is gone': '{item.title}は削除されました', Add: '追加' });
  });
  it('is the same after the editor of blocks has had it', () => {
    defineBlocks();
    const { project: now } = withBlocks(p);
    for (const name of ['shared', 'main']) {
      const ws = new Blockly.Workspace();
      const { save, load } = Blockly.serialization.workspaces;
      setWorld(ws, { project: now, name, known: () => readBlocks(save(ws), { project: now, name }) });
      load(now.logic[name].blocks, ws);
      expect(codeFrom(save(ws), { project: now, name }).code).toBe(codeOf(now, name).code);
    }
  });
});
