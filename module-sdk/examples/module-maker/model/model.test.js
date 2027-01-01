import { describe, expect, it } from 'vitest';
import { check } from '../../../rules.mjs';
import { manifestOf, packageFiles, textFiles } from './generate.js';
import { print } from './print.js';
import { work } from '../made/expr.js';
import { addData, addPlace, addScreen, copyPart, copyScreen, findPart, freeName, isName, movePart, nameFrom, newPart, newProject, partNames, putPart, renameData, renamePart, renameScreen, setLogic, setProps, stepPart, tidy } from './project.js';
import { permissionsOf } from './uses.js';
import { progressOf, sameHoles, textsInCode, textsOf } from './words.js';

/** A small module with a bit of everything. */
function water() {
  let p = newProject({ name: 'Water tracker', summary: 'Count glasses' });
  ({ project: p } = addData(p, 'glasses', { kind: 'number' }));
  ({ project: p } = addData(p, 'goal', { kind: 'number', start: 8 }));
  p = putPart(p, newPart(p, 'card'), { screen: 'main' });
  p = putPart(p, newPart(p, 'text', { text: '{glasses} of {goal} glasses' }), { screen: 'main', inside: 'card' });
  p = putPart(p, newPart(p, 'progress', { value: 'glasses', most: 'goal' }), { screen: 'main', inside: 'card' });
  p = putPart(p, newPart(p, 'button', { text: 'Add a glass', showWhen: 'glasses < goal' }), { screen: 'main', inside: 'card' });
  p = setLogic(p, 'main', { use: 'code', text: "import { data, toast, when } from './kit.js';\n\nwhen.pressed('button', () => {\n  data.glasses += 1;\n  if (data.glasses === data.goal) toast('Goal reached!');\n});\n" });
  return { ...p, words: { ja: { 'Add a glass': '1杯追加', '{glasses} of {goal} glasses': '{goal}杯中{glasses}杯' } } };
}

describe('a project', () => {
  it('comes through tidy as it was', () => {
    expect(tidy(JSON.parse(JSON.stringify(water())))).toEqual(water());
  });
  it('is put right when it is not', () => {
    const p = tidy({ format: 1, screens: { main: { parts: [{ type: 'text', name: 'a' }, { type: 'text', name: 'a' }, { type: 'nope' }, null] }, lost: {} }, places: { page: { screens: ['main', 'gone'] } } });
    expect(partNames(p)).toEqual(['a', 'a2']);
    expect(Object.keys(p.screens)).toEqual(['main']);
    expect(Object.keys(tidy({}).places)).toEqual(['page']);
    expect(() => tidy({ format: 99 })).toThrow('newer');
  });
  it('moves parts about', () => {
    let p = water();
    p = movePart(p, 'button', { screen: 'main', inside: 'card', at: 0 });
    expect(findPart(p, 'card').part.parts.map((x) => x.name)).toEqual(['button', 'text', 'progress']);
    p = movePart(p, 'button', { screen: 'main', inside: 'card', at: 2 });
    expect(findPart(p, 'card').part.parts.map((x) => x.name)).toEqual(['text', 'button', 'progress']);
    p = stepPart(stepPart(p, 'button', 1), 'button', 1);
    expect(p.screens.main.parts.map((x) => x.name)).toEqual(['card', 'button']);
    expect(movePart(p, 'card', { screen: 'main', inside: 'card' })).toBe(p);
  });
  it('makes copies with names of their own', () => {
    const { project, name } = copyPart(water(), 'card');
    expect(name).toBe('card2');
    expect(partNames(project)).toEqual(['card', 'text', 'progress', 'button', 'card2', 'text2', 'progress2', 'button2']);
    const again = copyScreen(water(), 'main');
    expect(again.project.logic[again.name].text).toContain("when.pressed('button2'");
  });
  it('renames everywhere', () => {
    let p = renameData(water(), 'glasses', 'cups');
    expect(findPart(p, 'text').part.props.text).toBe('{cups} of {goal} glasses');
    expect(p.words.ja['{cups} of {goal} glasses']).toBe('{goal}杯中{cups}杯');
    expect(findPart(p, 'button').part.props.showWhen).toBe('cups < goal');
    expect(p.logic.main.text).toContain('data.cups += 1');
    p = renamePart(p, 'button', 'add');
    expect(p.logic.main.text).toContain("when.pressed('add'");
    p = addScreen(p, 'page', 'More about it').project;
    p = setProps(p, 'add', { opens: 'moreAboutIt' });
    p = renameScreen(p, 'moreAboutIt', 'about');
    expect(findPart(p, 'add').part.props.opens).toBe('about');
    expect(p.places.page.screens).toEqual(['main', 'about']);
  });
});

describe('the package', () => {
  const made = (p) => packageFiles(p, { kit: 'export {};', styles: '' });
  it('is one that installs, whatever the module is called', () => {
    for (const name of ['メイン', "it's \"so\"", '</script><script>', '😀👨‍👩‍👧', 'مرحبا', '\u202e\u2028x', '{glasses}', 'constructor', 'half \ud83d', 'a\\n\nb', 'm² area', 'A module with a name of fifty or so letters, all in all']) {
      let p = addData(newProject({ name, summary: name, author: name }), name, { kind: 'text', start: name }).project;
      p = putPart(p, newPart(p, 'text', { text: name }), { screen: 'main' });
      const more = addScreen(p, 'page', name);
      p = ['block', 'panel', 'action'].reduce((q, place) => addPlace(q, place), setLogic(more.project, more.name, { use: 'code', text: 'let a;' }));
      p = { ...p, languages: ['ja'], words: { ja: { [name]: name } } };
      const files = made(p);
      expect(check(files).errors, name).toEqual([]);
      expect([...files.keys()], name).toContain(/^[ -~]+$/.test(more.name) ? `${more.name}.js` : 'file.js');
    }
  });
  it('has only files that the app finds: with plain letters in their names', () => {
    const files = { '週.js': "import { b } from './kit2.js';\nexport const a = b;", 'kit2.js': 'export const b = 1;', 'ｋｉｔ.js': '', 'été.css': 'p {}', 'thing2.js': '' };
    let p = { ...water(), files };
    for (const [title, text] of [['設定', "import { a } from './週.js';\nwhen.opens(() => toast('./週', a));"], ['設定', 'let b;'], ['今日2', 'let c;']]) {
      const more = addScreen(p, 'page', title);
      p = setLogic(more.project, more.name, { use: 'code', text });
    }
    expect(Object.keys(p.screens)).toEqual(['main', '設定', '設定2', '今日2']);
    const all = new Map([...made(p)].map(([path, body]) => [path, new TextDecoder().decode(body)]));
    const names = [...all.keys()].filter((path) => !/^(?:page|project|kit|main|module|maker|words|icon)\./.test(path));
    expect(names).toEqual(['file.js', 'file2.js', 'file3.js', 'file4.js', 'kit2.js', 'kit3.js', 'ete.css', 'thing2.js']);
    expect(all.get('page.js')).toContain("import './file.js';\nimport './file2.js';\nimport './file3.js';\n");
    expect(all.get('page.html')).toContain('href="./ete.css"');
    expect(all.get('file.js')).toContain("from './file4.js'");
    expect(all.get('file4.js')).toContain("from './kit2.js'");
    // (Everything else is called as it was.)
    expect(all.get('project.js')).toContain('設定');
    expect(made(water())).toEqual(made({ ...water(), files: {} }));
  });
  it('is one that installs', () => {
    let p = water();
    for (const id of ['block', 'panel', 'action']) p = addPlace(p, id);
    p = { ...p, icon: { name: 'Add', d: 'M19 13z' } };
    expect(check(made(p))).toMatchObject({ errors: [], warnings: [] });
  });
  it('asks for what is used and no more', () => {
    expect(permissionsOf(water())).toEqual(['storage']);
    const p = water();
    expect(permissionsOf(setLogic(p, 'main', { text: "// notes.create\nlabels.list(); say('notes.update')" }))).toEqual(['labels.read', 'storage']);
    expect(permissionsOf(putPart(p, newPart(p, 'notes'), { screen: 'main' }))).toEqual(['notes.read', 'storage', 'events']);
    // (Two slashes in a text are no comment, and what is in ${…} is done, too.)
    expect(permissionsOf(putPart(p, newPart(p, 'photo'), { screen: 'main' }))).toEqual(['storage', 'uploads']);
    const needs = (text) => permissionsOf(setLogic({ ...p, data: {} }, 'main', { text }));
    expect([needs('go(`https://a.example/${x}`); labels.list();'), needs('t(`${await labels.list()}`);'), needs('notes?.get(id);')]).toEqual([['labels.read'], ['labels.read'], ['notes.read']]);
    expect([needs("toast('{note.title} was counted');"), needs("// '{note.title}'\nt('{notes}');")]).toEqual([['notes.read'], []]);
  });
  it('has its names in other languages', () => {
    const p = { ...water(), words: { ja: { 'Water tracker': '水分' } } };
    expect(manifestOf(p).name_localized).toEqual({ ja: '水分' });
  });
  it('never has a block that starts with nothing: the app would not draw it', () => {
    const first = (p) => manifestOf(p).slots.at(-1).template;
    const p = addPlace(water(), 'block');
    expect(first(p)).toBe('Water tracker');
    expect(first({ ...p, places: { ...p.places, block: { ...p.places.block, template: ' ' } } })).toBe('Water tracker');
    expect(first(addData(p, 'cups', { kind: 'number', start: 2, keep: 'block' }).project)).toBe('cups: 2');
  });
  it('can be read', () => {
    expect(textFiles(water()).get('project.js')).toMatchSnapshot();
    expect(print({ 'a-b': ["it's", true], c: undefined, d: null })).toBe("{ 'a-b': ['it\\'s', true], d: null }");
  });
});

describe('the words', () => {
  it('are found in the layout and in the code', () => {
    expect(textsOf(water()).map((t) => t.text)).toEqual(['Water tracker', 'Count glasses', '{glasses} of {goal} glasses', 'Add a glass', 'Goal reached!']);
    expect(textsInCode("confirm('Sure?', { ok: 'Yes, go' }); tn(n, '{n} cup', '{n} cups'); choose('Size', ['S', \"L\"]); // t('no')\n// t('no')")).toEqual(['Sure?', 'Size', '{n} cups', 'S', 'L', 'Yes, go']);
    expect(textsInCode("choose(item.title, ['Rename', 'Delete']); choose(t('In {place}', { place }), ['A'])")).toEqual(['In {place}', 'Rename', 'Delete', 'A']);
  });
  it('know how far they are', () => {
    expect(progressOf(water(), 'ja')).toMatchObject({ done: 2, total: 5, wrong: [] });
    expect(sameHoles('{a} of {b + 1}', '{b+1} {a}')).toBe(true);
    expect(sameHoles('{a}', 'a')).toBe(false);
  });
});

describe('names and words', () => {
  it('names are what JavaScript and the sums both take', () => {
    for (const words of ['Area in m²', '½ cup', '1. Tag', '今日のメモ', 'ドリンク', '😀 smile', '𠮷野家', '$day', 'İlk', 'constructor', 'class', 'a'.repeat(80), '{glasses} left', '']) {
      const name = nameFrom(words);
      expect(isName(name), words).toBe(true);
      // oxlint-disable-next-line no-new-func
      expect(new Function(`const data = { ${name}: 2 }; return data.${name};`)(), words).toBe(2);
      expect(work(`${name} * 2`, (one) => (one === name ? 4 : undefined)), words).toBe(8);
      expect(isName(freeName(name, [name])), words).toBe(true);
    }
    expect(['m²', '$day', 'a b', '__proto__', 'class', 'item', 'x'.repeat(41)].filter(isName)).toEqual([]);
  });
  it('data of the same name as a field of a list is left alone in it', () => {
    let p = addData(newProject(), 'title', { kind: 'text' }).project;
    p = addData(p, 'books', { kind: 'records', fields: { title: { kind: 'text' } } }).project;
    p = putPart(p, newPart(p, 'text', { text: 'Called {title}' }), { screen: 'main' });
    const list = newPart(p, 'list', { items: 'books', only: 'title != ""', empty: 'None for {title}', showWhen: 'title' });
    p = putPart(p, list, { screen: 'main' });
    p = putPart(p, { ...newPart(p, 'text', { text: 'Called {title}', showWhen: 'title' }), name: 'inside' }, { screen: 'main', inside: list.name });
    p = { ...p, words: { ja: { 'Called {title}': '{title}です' } } };
    const now = renameData(p, 'title', 'heading');
    expect(findPart(now, 'text').part.props.text).toBe('Called {heading}');
    expect(findPart(now, 'inside').part.props).toEqual({ text: 'Called {title}', look: 'normal', align: 'start', showWhen: 'title' });
    expect(findPart(now, 'list').part.props).toMatchObject({ items: 'books', only: 'title != ""', empty: 'None for {heading}', showWhen: 'heading' });
    expect(now.words.ja).toEqual({ 'Called {heading}': '{heading}です', 'Called {title}': '{title}です' });
  });
  it('data is called something else in code: wherever it says data, and in its texts', () => {
    const renamedTo = (text, more = {}) => renameData(setLogic({ ...newProject(), data: { goal: { kind: 'number' }, cups: { kind: 'number' }, ...more } }, 'main', { use: 'code', text }), 'goal', 'aim').logic.main.text;
    const same = ['my.data.goal', 'mydata.goal', 'data.goals', 'データdata.goal', "t('{goal} to go', { goal: 3 })", "toast('{n} of {goal}', { n, goal })", "say('goal')", 'const { goal } = item;', 't(`{goal}`)'];
    for (const code of same) expect(renamedTo(code), code).toBe(code);
    expect(renamedTo("data?.goal; data['goal'] = data . goal; [...data.goal]; data?.[\"goal\"]")).toBe("data?.aim; data['aim'] = data . aim; [...data.aim]; data?.[\"aim\"]");
    expect(renamedTo("t('{cups} of {goal}'); toast('{goal}!', { undo: () => {} }); tn(3, '{n} of {goal}', '{n} of {goal + 1}')")).toBe("t('{cups} of {aim}'); toast('{aim}!', { undo: () => {} }); tn(3, '{n} of {aim}', '{n} of {aim + 1}')");
    expect(renamedTo('const { cups, goal } = data; let { goal: a, goal = 2 } = data;')).toBe('const { cups, aim: goal } = data; let { aim: a, aim: goal = 2 } = data;');
    // A thing in a list has a field of this name, too: then that is meant where there is one.
    const books = { books: { kind: 'records', fields: { goal: { kind: 'number' } } } };
    expect(renamedTo("toast('{goal}', { item }); toast('{goal}')", books)).toBe("toast('{goal}', { item }); toast('{aim}')");
    expect(renamedTo("toast('{goal}', { item })")).toBe("toast('{aim}', { item })");
  });
  it('tn() is found whatever it counts', () => {
    expect(textsInCode("tn(data.books.filter((b) => b.kind === 'a, b').length, '{n} book', '{n} books'); tn(count(data.books, 'done', 'yes'), 'One', 'Several')")).toEqual(['{n} books', 'Several']);
  });
  it('words after an address in the same line are found', () => {
    expect(textsInCode("open(`https://a.example/${id}`); toast('Done'); // toast('not this')")).toEqual(['Done']);
  });
  it('a screen is not called what a file is', () => {
    expect(addScreen({ ...newProject(), files: { 'week.js': '' } }, 'page', 'Week').name).toBe('week2');
  });
});
