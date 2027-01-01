import { describe, expect, it } from 'vitest';
import { codeProblems, problemsOf } from '../model/problems.js';
import { addData, addPlace, addScreen, findPart, newPart, newProject, putPart, setBar, setFields, setFile, setLogic, setPlace, setProps, tidy } from '../model/project.js';
import { ruleProblems } from './rules.js';

/** A module with nothing to say about it. */
function good() {
  let p = newProject({ name: 'Water tracker', summary: 'Count glasses', icon: { name: 'Add', d: 'M19 13z' }, languages: [] });
  ({ project: p } = addData(p, 'glasses', { kind: 'number' }));
  ({ project: p } = addData(p, 'goal', { kind: 'number', start: 8 }));
  ({ project: p } = addData(p, 'books', { kind: 'records', fields: { title: { kind: 'text' }, done: { kind: 'yesno' } } }));
  const put = (type, props, inside) => (p = putPart(p, newPart(p, type, props), { screen: 'main', inside }));
  put('text', { text: '{glasses} of {goal} glasses' });
  put('progress', { value: 'glasses', most: 'goal' });
  put('button', { text: 'Add a glass', showWhen: 'glasses < goal' });
  put('list', { items: 'books' });
  put('checkbox', { label: '{title}', data: 'item.done' }, 'list');
  put('numberField', { label: 'Goal', data: 'goal' });
  return setLogic(p, 'main', { use: 'code', text: "import { data, when } from './kit.js';\n\nwhen.pressed('button', () => (data.glasses += 1));\n" });
}
const ids = (p, level) => problemsOf(p).filter((one) => !level || one.level === level).map((one) => one.id);
const one = (p, id) => problemsOf(p).find((x) => x.id === id) || expect.fail(`${id} is not among ${ids(p).join(', ')}`);
/** What is found, and nothing any more once its fix ran. */
function fixes(p, id) {
  const found = one(p, id);
  const after = found.fix.run(p);
  expect(ids(after)).not.toContain(id);
  return after;
}

describe('what to look at', () => {
  it('is nothing in a good module', async () => {
    expect(problemsOf(good())).toEqual([]);
    expect(await codeProblems(good())).toEqual([]);
  });
  it('is the worst first, each with a place to go to', () => {
    const all = problemsOf(setFields(newProject(), { id: 'X' }));
    expect(all.map((p) => p.level)).toEqual([...all.map((p) => p.level)].sort((a, b) => ['error', 'warning', 'hint'].indexOf(a) - ['error', 'warning', 'hint'].indexOf(b)));
    expect(all[0]).toMatchObject({ id: 'rule id', level: 'error', field: 'id', at: { tab: 'details', reveal: { section: 'about', field: 'id' } } });
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
  });
});

describe('the parts', () => {
  it('that keep nothing get data of their own', () => {
    const p = putPart(good(), newPart(good(), 'textField', { label: 'A new book' }), { screen: 'main' });
    const after = fixes(p, 'keeps textField');
    expect(after.data.aNewBook).toMatchObject({ kind: 'text' });
    expect(findPart(after, 'textField').part.props.data).toBe('aNewBook');
    // (Unless the code takes what is in it.)
    expect(ids(setLogic(p, 'main', { text: `${p.logic.main.text}part('textField').value;` }))).not.toContain('keeps textField');
  });
  it('that count in a tab need data to go on while another one is open', () => {
    let p = putPart(good(), newPart(good(), 'tabs'), { screen: 'main' });
    const tab = findPart(p, 'tabs').part.parts[0].name;
    p = putPart(p, newPart(p, 'timer'), { screen: 'main', inside: tab });
    expect(findPart(fixes(p, 'tab timer'), 'timer').part.props.data).toBe('timer');
    // (In a list each thing needs its own.)
    p = putPart(p, newPart(p, 'list', { items: 'books' }), { screen: 'main', inside: tab });
    p = putPart(p, newPart(p, 'timer'), { screen: 'main', inside: 'list2' });
    expect(one(p, 'tab timer2').fix).toBeUndefined();
    // (Nobody leaves it where there are no tabs.)
    expect(ids(putPart(good(), newPart(good(), 'timer'), { screen: 'main' }))).toEqual([]);
  });
  it('with data that is gone or of another kind', () => {
    const p = setProps(good(), 'numberField', { data: 'gaol' });
    expect(one(p, 'data numberField').fix.label).toBe('Write goal');
    expect(findPart(fixes(p, 'data numberField'), 'numberField').part.props.data).toBe('goal');
    expect(fixes(setProps(good(), 'numberField', { data: 'weight' }), 'data numberField').data.weight).toMatchObject({ kind: 'number' });
    expect(one(setProps(good(), 'numberField', { data: 'books' }), 'kind numberField').text).toContain('List of things');
    expect(fixes(setProps(good(), 'checkbox', { data: 'item.don' }), 'data checkbox')).toBeTruthy();
  });
  it('with sums that are not right', () => {
    expect(one(setProps(good(), 'button', { showWhen: 'glasses <' }), 'sum showWhen button').text).toBe("Show only when: It isn't finished yet");
    const p = fixes(setProps(good(), 'text', { text: '{glases} of {goal}' }), 'sum text text');
    expect(findPart(p, 'text').part.props.text).toBe('{glasses} of {goal}');
    // (Fields are only there in the list.)
    expect(ids(setProps(good(), 'text', { text: '{title}' }))).toContain('sum text text');
    expect(ids(setProps(good(), 'list', { only: 'not done', sortBy: 'nope' }))).toEqual(['field sortBy list']);
  });
  it('that do nothing or lead nowhere', () => {
    const p = setLogic(good(), 'main', { text: '' });
    expect(ids(p)).toEqual(['nothing button']);
    expect(ids(setProps(p, 'button', { opens: 'about' }))).toEqual(['opens button']);
    expect(ids(fixes(setProps(p, 'button', { opens: 'about' }), 'opens button'))).toEqual(['nothing button']);
    expect(ids(setLogic(p, 'main', { text: "for (const name of ['button']) when.pressed(name, () => {});" }))).toEqual([]);
    const other = addPlace(good(), 'panel');
    expect(one(setProps(other, 'button', { opens: 'panelScreen' }), 'opens button').text).toContain('another place');
    expect(ids(setBar(good(), 'main', [{ name: 'info', label: 'About', icon: { d: 'M0 0' } }]))).toEqual(['nothing info']);
  });
  it('with pictures that are not there', () => {
    const p = putPart(good(), newPart(good(), 'picture', { from: 'pictures/cat.webp', words: 'A cat' }), { screen: 'main' });
    expect(ids(p)).toEqual(['picture picture']);
    expect(ids({ ...p, pictures: { 'cat.webp': 'data:image/webp;base64,AA' } })).toEqual([]);
    expect(fixes(setProps(p, 'picture', { from: 'https://Example.com/cat.png' }), 'site picture').network).toEqual(['https://example.com']);
  });
  it('that are tabs: one with nothing on its label', () => {
    const p = putPart(good(), newPart(good(), 'tabs', {}), { screen: 'main' });
    const [first, second] = findPart(p, 'tabs').part.parts.map(({ name }) => name);
    expect([ids(p), ids(setProps(p, first, { text: '' })), ids(setProps(p, second, { text: '', icon: { name: 'Add', d: 'M1 1' } }))]).toEqual([[], [`text ${first}`], []]);
  });
  it('that are boards: where a card keeps its column, and columns that are called the same', () => {
    const p = putPart(good(), newPart(good(), 'board', {}), { screen: 'main' });
    expect(ids(p)).toEqual(['list board']);
    expect(ids(fixes(p, 'list board'))).toEqual(['column board']);
    const books = setProps(p, 'board', { items: 'books' });
    const made = fixes(books, 'column board');
    expect([one(books, 'column board').fix.label, findPart(made, 'board').part.props.field, made.data.books.fields.state, ids(made)]).toEqual(['Make a field for it', 'state', { kind: 'text' }, []]);
    expect(one(setProps(made, 'board', { field: undefined }), 'column board').fix.label).toBe('Take state');
    const twice = setProps(made, 'board', { columns: ['New', 'Old', 'New'] });
    expect([ids(twice), one(twice, 'columns board').text, ids(setProps(twice, 'board', { from: 'books' }))]).toEqual([['columns board'], 'Two columns are called “New”', []]);
    expect(ids(setProps(made, 'board', { items: 'goal' }))).toEqual(['kind board']);
  });
  it('that show a list nobody made', () => {
    const p = putPart(good(), newPart(good(), 'chart', {}), { screen: 'main' });
    expect(fixes(p, 'list chart').data.chart).toMatchObject({ kind: 'list' });
    expect(one(setProps(p, 'chart', { values: 'books' }), 'field field chart').fix).toBeFalsy();
    // (A pie without a number shows how many there are. What its slices are called it has to know.)
    const pie = setProps(p, 'chart', { look: 'pie', values: 'books' });
    expect(ids(pie)).toEqual(['field nameField chart']);
    expect(ids(fixes(pie, 'field nameField chart'))).toEqual([]);
  });
});

describe('the module', () => {
  it('has screens that people get to, with something on them', () => {
    const { project, name } = addScreen(good(), 'page', 'About');
    expect(ids(project)).toEqual([`lost ${name}`, `empty ${name}`]);
    expect(ids(setProps(project, 'button', { opens: name }))).toEqual([`empty ${name}`]);
    expect(ids(setLogic(project, 'shared', { use: 'code', text: `go('${name}')` }))).toEqual([`empty ${name}`]);
  });
  it('may have a menu entry that shows nothing', () => {
    const p = addPlace(good(), 'action');
    expect(ids(p)).toEqual(['empty actionScreen']);
    expect(ids(setLogic(p, 'actionScreen', { use: 'code', text: "toast('Done');" }))).toEqual([]);
  });
  it('has data that is used and kept', () => {
    const p = addData(good(), 'extra', { kind: 'text', keep: 'block' }).project;
    expect(ids(p)).toEqual(['block extra', 'unused extra']);
    expect(ids(fixes(p, 'unused extra'))).toEqual([]);
  });
  it('has all its words', () => {
    const p = { ...good(), languages: ['ja'], words: { ja: { '{glasses} of {goal} glasses': '{glasses}杯' } } };
    expect(ids(p)).toEqual(['holes ja', 'missing ja']);
    expect(one(p, 'missing ja').text).toMatch(/^\d+ texts are missing in Japanese$/);
  });
  it('keeps to the rules of the server', () => {
    const wrong = { ...setPlace(addPlace(good(), 'block'), 'block', { language: 'Math 2' }), id: 'calendar', version: '1', summary: 'x'.repeat(201), network: ['https://a.example/x'], name: '', languages: ['ja'], words: { ja: { 'Water tracker': 'あ'.repeat(41) } } };
    const all = ruleProblems(wrong);
    expect(all.map((p) => p.field).sort()).toEqual(['id', 'language', 'name', 'network https://a.example/x', 'summary', 'title block ja', 'version']);
    expect(all.every((p) => p.level === 'error' && !p.text.includes('module.json'))).toBe(true);
    expect(ruleProblems(setFile(good(), 'data.csv', 'a,b'))[0]).toMatchObject({ field: 'file data.csv', at: { reveal: { section: 'files' } } });
  });
  it('has files that are its own and run', () => {
    expect(ids(setFile(good(), 'main.js', ''))).toContain('taken main.js');
    const p = setFile(good(), 'week.js', 'export const week = 1;');
    expect(ids(p)).toEqual(['alone week.js']);
    expect(ids(setLogic(p, 'main', { text: `import { week } from './week.js';\n${p.logic.main.text}` }))).toEqual([]);
  });
});

describe('the code', () => {
  const found = (text) => codeProblems(setLogic(good(), 'main', { text }));
  it('has to be readable', async () => {
    const [p] = await found("import { when } from './kit.js';\nwhen.pressed('button', () => {\n");
    expect(p).toMatchObject({ level: 'error', icon: 'code', at: { tab: 'logic', screen: 'main', logic: null } });
    expect(p.where).toMatch(/line \d/);
  });
  it('has to import what there is, else nothing starts', async () => {
    expect((await found("import { a } from './gone.js';\na();")).map((p) => p.level)[0]).toBe('error');
  });
  it('names parts that are there, and is put right', async () => {
    const text = "import { part, when } from './kit.js';\nwhen.pressed('button', () => part('textt').hide());";
    const [p] = await found(text);
    expect(p).toMatchObject({ level: 'warning', at: { reveal: { line: 2 } } });
    expect(p.fix.run(setLogic(good(), 'main', { text })).logic.main.text).toContain("part('text')");
  });
});

it('goes through a large module in no time', () => {
  let p = good();
  const card = { type: 'card', props: {}, parts: Array.from({ length: 9 }, () => ({ type: 'text', props: { text: '{glasses} of {goal} glasses' } })) };
  p = tidy({ ...p, screens: { main: { ...p.screens.main, parts: [...p.screens.main.parts, ...Array.from({ length: 50 }, () => structuredClone(card))] } } });
  problemsOf(p);
  const at = performance.now();
  expect(problemsOf(p)).toEqual([]);
  expect(performance.now() - at).toBeLessThan(200);
});
