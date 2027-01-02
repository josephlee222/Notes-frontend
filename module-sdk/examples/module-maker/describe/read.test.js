// @vitest-environment jsdom
// A project out of an answer: the real ones, and all the ways in which one may be a little wrong.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { codeProblems, problemsOf } from '../model/problems.js';
import { allParts, tidy } from '../model/project.js';
import { ANSWERS, answer, files, ICONS, made, read, readAnswer } from './testing.js';
import { filesIn, projectFrom } from './read.js';

const problems = async (project) => [...problemsOf(project), ...(await codeProblems(project))].filter(({ level }) => level !== 'hint').map(({ where, text }) => `${where}: ${text}`);
const notes = ({ notes: all }) => all.map(({ file, where, text, level }) => `${level === 'hint' ? '(hint) ' : ''}${file} ${where}: ${text}`);
const parts = ({ project }, screen = 'main') => allParts(project.screens[screen].parts);
/** What is set in one part with these properties. */
const props = (raw) => made([raw]).project.screens.main.parts[0].props;
const WATER = answer('water');

afterEach(() => vi.unstubAllGlobals());

describe('real answers', () => {
  it('make a module in which nothing is wrong', async () => {
    for (const name of Object.keys(ANSWERS)) {
      const { project, notes: all } = readAnswer(name);
      expect([name, all.filter(({ level }) => level !== 'hint'), name === 'stats.haiku' ? [] : await problems(project)]).toEqual([name, [], []]);
      // (Nothing that the maker would drop is left in it.)
      expect(tidy(project)).toEqual(project);
    }
  });
  it('say what the module is', () => {
    const { project } = readAnswer('pays.sonnet');
    expect(project).toMatchObject({ id: 'who-pays-next', name: 'Who pays next', icon: { name: 'Restaurant' }, color: '#c2571a', language: 'en', languages: ['ja'], places: { page: { screens: ['main', 'history', 'entry', 'friends'] } } });
    expect(project.words.ja['Who pays next']).toBe('次は誰が払う？');
    expect(readAnswer('poll.sonnet').project).toMatchObject({ id: 'my-module', name: '投票', language: 'zh-Hans', languages: [], places: { block: { screens: ['main'] } } });
    // (A panel alone is a panel alone.)
    expect(Object.keys(readAnswer('stats.haiku').project.screens)).toEqual(['stats']);
  });
  it('take other names where sums have a word like that', () => {
    const { project, notes: all } = readAnswer('cards.sonnet');
    expect(project.data.backText).toMatchObject({ kind: 'text' });
    expect(project.data.round.fields).toEqual({ front: { kind: 'text' }, backText: { kind: 'text' } });
    expect(parts({ project }).some(({ props: { text } }) => text === '{backText}')).toBe(true);
    expect(project.logic.main.text).toContain('data.backText = ');
    expect(project.logic.main.text).not.toMatch(/\.back\b/);
    expect(all.map(({ where, level }) => [where, level])).toEqual([['back', 'hint'], ['round.back', 'hint']]);
  });
  it('bring in what the code uses', () => {
    const { project } = readAnswer('pays.sonnet');
    expect(project.logic.main.text).toMatch(/^import \{ [\w, ]+ \} from '\.\/kit\.js';\nimport \{ [\w, ]+ \} from '\.\/shared\.js';\n\nwhen\./);
    expect(project.logic.shared.text).toMatch(/^import \{ [\w, ]+ \} from '\.\/kit\.js';\n\n[\s\S]*^export function update\(\) \{$/m);
  });
});

describe('an answer that is a little wrong', () => {
  const right = read(WATER).project;
  const same = (text) => expect(read(text).project).toEqual(right);
  it('may have curly quotes, comments and commas', () => {
    const inFiles = (kind, fn) => WATER.replace(new RegExp(`(=== \\w+\\.${kind} ===\\n)([\\s\\S]*?)(?=\\n===)`, 'g'), (_, name, body) => name + fn(body));
    const curly = (text) => text.replace(/"([^"\n]*)"/g, '“$1”');
    same(inFiles('json', curly));
    same(inFiles('json', (text) => curly(text).replace(/'(\w+)'/g, '‘$1’')));
    same(inFiles('js', (text) => text.replace(/'([^'\n]*)'/g, '‘$1’')));
    same(inFiles('js', (text) => text.replace(/&/g, '&amp;').replace(/>/g, '&gt;').replace(/</g, '&lt;')));
    same(inFiles('json', (text) => text.replace(/([}\]"])\n/g, '$1,\n').replace(/\{\n/, '{\n  // what it is\n').replace(/,\n/, ', /* and so on */\n')));
    same(inFiles('json', (text) => text.replace(/"(\w+)":/g, '$1:')));
  });
  it('may bring in what it uses by itself', () => {
    same(WATER.replace('=== main.js ===', "=== main.js ===\nimport { when, data, toast } from './kit.js';\nimport { nothing } from './shared.js';\n"));
    const { project } = made([], "import { count as howMany } from 'notes-kit';\nimport { week } from './week.js';\n\nwhen.opens(() => { data.goal = howMany(week()); });\n");
    expect(project.logic.main.text.split('\n').slice(0, 4)).toEqual(["import { count as howMany, data, when } from './kit.js';", "import { week } from './week.js';", '', 'when.opens(() => { data.goal = howMany(week()); });']);
    // (A name that one handler has for itself is still the kit's in the next.)
    expect(made([], "when.opens(() => { const count = 2; data.goal = count; });\nwhen.newDay(() => { data.goal = count(data.books); });").project.logic.main.text).toMatch(/^import \{ count, data, when \}/);
    // (And screen.width is the browser's.)
    expect(made([], 'when.opens(() => { data.goal = screen.width; });').project.logic.main.text).toMatch(/^import \{ data, when \}/);
  });
  it('gets what the kit has, also where a new browser has one of the same name', () => {
    vi.stubGlobal('when', () => {});
    expect(made([], "when.opens(() => toast('Hi'));").project.logic.main.text).toMatch(/^import \{ toast, when \}/);
  });
  it('may call things as other libraries do', () => {
    expect(parts(made([{ type: 'Input', data: 'draft' }, { type: 'toggle' }, { type: 'progress-bar' }, { type: 'LineChart' }, { type: 'Star rating' }, { type: 'kanban' }, { type: 'vstack', children: [{ type: 'label', text: 'x' }] }])).map(({ type }) => type)).toEqual(['textField', 'switch', 'progress', 'chart', 'rating', 'board', 'column', 'text']);
    expect(props({ type: 'LineChart' }).look).toBe('line');
    expect(props({ type: 'button', label: 'Add', variant: 'contained', fullWidth: true, icon: 'AddRounded' })).toMatchObject({ text: 'Add', look: 'filled', wide: true, icon: { name: 'Add' } });
    expect(props({ type: 'button', props: { text: 'Add', look: 'Soft' } })).toMatchObject({ text: 'Add', look: 'tonal' });
    expect(props({ type: 'textField', placeholder: 'What?', rows: '3', bind: 'data.draft' })).toMatchObject({ hint: 'What?', lines: 3, data: 'draft' });
    expect(props({ type: 'choice', options: [{ value: 'a', label: 'One' }, 'Two', 3] })).toMatchObject({ options: ['One', 'Two', '3'] });
    expect(props({ type: 'choice', options: 'books' })).toMatchObject({ from: 'books' });
    expect(props({ type: 'choice', options: 'One, Two' })).toMatchObject({ options: ['One', 'Two'] });
  });
  it('may write sums as code', () => {
    expect(props({ type: 'progress', value: '{data.goal}', most: 'Math.max(data.goal, 1)', label: '{{data.goal}} of ${goal}' })).toMatchObject({ value: 'goal', most: 'max(goal, 1)', label: '{goal} of ${goal}' });
    expect(props({ type: 'text', text: '{words(note().content)} {data.books?.length} {plural(goal, ‘day’, ‘days’)}', showWhen: 'data.goal > 0' })).toMatchObject({ text: "{words(note.content)} {books.length} {plural(goal, 'day', 'days')}", showWhen: 'goal > 0' });
    expect(props({ type: 'text', text: 'In {{ }} and {{not a sum}}' }).text).toBe('In {{ }} and {{not a sum}}');
    expect(props({ type: 'progress', value: 3, most: 10 })).toMatchObject({ value: '3', most: '10' });
  });
  it('has what goes without saying', () => {
    expect(props({ type: 'button' })).toEqual({ look: 'filled' });
    expect(props({ type: 'list', items: 'books' })).not.toHaveProperty('empty');
    expect(props({ type: 'list', items: 'books', empty: '' }).empty).toBe('');
  });
  it('tells of all that is left out', () => {
    const found = made([{ type: 'map', name: 'where', parts: [{ type: 'text', name: 'inside' }] }, { type: 'button', name: 'add', onPress: 'add()', look: 'fancy', icon: 'Zzzz' }, { type: 'text', name: 'words', text: { a: 1 }, parts: [{ type: 'text', name: 'under' }] }], '', { color: 'green', places: { page: ['main'], watch: ['main'] }, network: ['https://example.com'], data: { odd: { kind: 'matrix' }, many: { kind: 'number', start: 'four' } } });
    expect(notes(found)).toEqual([
      '(hint) module.json color: Invalid value for “color”: “green”',
      'module.json places: Unknown placement “watch”',
      '(hint) module.json network: Uses https://example.com. Allow it in Details › Websites.',
      'module.json odd: Invalid data type for “odd”: “matrix”',
      'module.json many: Invalid default value for “many”: “four”',
      'main.json where: Unknown component “map”',
      'main.json add: “button” has no “onPress”',
      'main.json add: Invalid value for “look”: “fancy”',
      '(hint) main.json add: Icon “Zzzz” not found',
      'main.json words: Invalid value for “text”: “{"a":1}”',
      "main.json words: “text” can't contain components. Moved below it.",
    ].sort((a, b) => notes(found).indexOf(a) - notes(found).indexOf(b)));
    expect(parts(found).map(({ name }) => name)).toEqual(['inside', 'add', 'words', 'under']);
    expect(found.project.network).toEqual([]);
  });
  it('may say data in short', () => {
    const { data } = made([], '', { data: { a: 5, b: 'text', c: 'Hello', d: true, e: ['x'], f: [{ name: 'Ann', age: 4 }], g: { type: 'boolean', default: true }, h: { kind: 'records', fields: ['name', { name: 'n', kind: 'int' }], start: [{ name: 'x' }] }, i: { kind: 'number', daily: true, keep: 'session' } } }).project;
    const short = Object.fromEntries(Object.entries(data).map(([name, { kind, start, fields }]) => [name, [kind, start, ...(fields ? [Object.entries(fields).map(([one, f]) => `${one} ${f.kind}`).join()] : [])]]));
    expect(short).toMatchObject({ a: ['number', 5], b: ['text', ''], c: ['text', 'Hello'], d: ['yesno', true], e: ['list', ['x']], f: ['records', [{ id: 's1', name: 'Ann', age: 4 }], 'name text,age number'], g: ['yesno', true], h: ['records', [{ id: 's1', name: 'x' }], 'name text,n number'] });
    expect(data.i).toEqual({ kind: 'number', start: 0, keep: 'open' });
  });
});

describe('names', () => {
  it('are different for each part, and its own screen knows it', () => {
    const more = { ...files([{ type: 'button', name: 'add', text: 'Add' }], "when.pressed('add', () => go('other'));"), 'other.json': JSON.stringify({ title: 'Other', parts: [{ type: 'button', name: 'add', text: 'Add, too' }, { type: 'button', name: 'add' }] }), 'other.js': "when.pressed('add', () => part('add').hide());" };
    const found = projectFrom(more, { icons: ICONS, languages: ['en'] });
    expect(parts(found, 'other').map(({ name }) => name)).toEqual(['add2', 'add3']);
    expect(found.project.logic.main.text).toContain("when.pressed('add',");
    expect(found.project.logic.other.text).toContain("when.pressed('add2', () => part('add2').hide())");
    expect(notes(found)).toEqual(['other.json add: Duplicate name “add”. One renamed to “add3”.']);
  });
  it('can be used in sums and code', () => {
    const found = projectFrom(
      {
        ...files([{ type: 'textField', name: 'the-draft', data: 'item' }, { type: 'text', name: 'x', text: '{item} {my-goal}' }, { type: 'numberField', name: 'y', data: 'my-goal' }, { type: 'list', name: 'list', items: 'books', only: 'item.done', parts: [{ type: 'text', name: 'line', text: '{item.title} {index} {id}: {note}' }, { type: 'progress', name: 'bar', value: 'len', most: "total(books, 'len')" }] }],
          "when.pressed('the-draft', () => { data.books.push({ title: data.item, note: '', len: data['my-goal'] }); reset('item'); });\nwhen.pressed('list', (item) => { item.note = note().title; toast('{note}', { note: item.note }); toast('{note}'); data.books = sorted(data.books, 'note'); addOne({ note: 'x' }); });\nfunction addOne({ note: words }) { data.item = words; }",
          { places: { panel: ['panel'] }, data: { item: 'text', 'my-goal': { kind: 'number' }, books: { kind: 'records', fields: { title: 'text', note: 'text', len: 'number', done: 'yesno' } } } }),
        'panel.json': JSON.stringify({ parts: [{ type: 'button', text: 'Go', opens: 'panel' }] }),
        'panel.js': "when.opens('panel', () => go('panel'));",
      },
      { icons: ICONS, languages: ['en'] },
    );
    const { project } = found;
    expect(Object.keys(project.data)).toEqual(['books', 'draft', 'goal', 'itemText', 'myGoal']);
    expect(Object.keys(project.data.books.fields)).toEqual(['title', 'noteText', 'len', 'done']);
    const shown = Object.fromEntries(parts(found).map(({ name, props: { text, data, only, value } }) => [name, text ?? data ?? only ?? value]));
    expect(shown).toMatchObject({ theDraft: 'itemText', y: 'myGoal', list: 'item.done', line: '{item.title} {index} {item.id}: {noteText}' });
    expect(shown.x).toContain('{itemText}');
    expect(project.logic.main.text.split('\n').slice(2).join('\n')).toBe(`when.pressed('theDraft', () => { data.books.push({ title: data.itemText, noteText: '', len: data['myGoal'] }); reset('itemText'); });
when.pressed('list', (item) => { item.noteText = note().title; toast('{note}', { note: item.noteText }); toast('{noteText}'); data.books = sorted(data.books, 'noteText'); addOne({ noteText: 'x' }); });
function addOne({ noteText: words }) { data.itemText = words; }
`);
    expect([Object.keys(project.screens), project.places.panel.screens, found.called]).toEqual([['main', 'panelScreen'], ['panelScreen', 'main'], { screens: { panelScreen: 'panel' }, parts: { theDraft: 'the-draft' } }]);
    expect(project.logic.panelScreen.text).toContain("when.opens('panelScreen', () => go('panelScreen'))");
    expect(project.screens.panelScreen.parts[0].props.opens).toBe('panelScreen');
  });
});

describe('where it shows', () => {
  const screens = { 'main.json': '{"title":"One","parts":[{"type":"button","name":"on","opens":"more"}]}', 'main.js': "when.pressed('on', () => go('more'));", 'more.json': '{"title":"Two","parts":[]}' };
  const places = (given, options) => projectFrom({ 'module.json': JSON.stringify({ name: 'x', places: given }), ...screens }, { languages: ['en'], ...options }).project;
  it('is understood however it is said', () => {
    const of = (...all) => Object.fromEntries(Object.entries(places(...all).places).map(([id, p]) => [id, p.screens.join(' ')]));
    expect(of({ page: ['main', 'more'] })).toEqual({ page: 'main more' });
    expect(of({ page: 'main', panel: { title: 'Beside', screens: ['more.json'] } })).toEqual({ page: 'main', panel: 'more' });
    expect(of(['note_action'])).toEqual({ action: 'main more' });
    expect(of('codeblock')).toEqual({ block: 'main more' });
    expect(of(undefined)).toEqual({ page: 'main more' });
    expect(of(undefined, { places: ['page', 'panel'] })).toEqual({ page: 'main', panel: 'more' });
    expect(of({ page: ['main', 'gone'], panel: [] })).toEqual({ page: 'main', panel: 'more' });
  });
  it('may be two places for one screen', () => {
    const p = places({ page: ['main', 'more'], panel: ['main', 'more'] });
    expect(p.places.panel.screens).toEqual(['main2', 'more2']);
    expect(p.screens.main2.parts[0]).toMatchObject({ name: 'on2', props: { opens: 'more2' } });
    expect(p.logic.main2.text).toContain("when.pressed('on2', () => go('more2'))");
  });
});

describe('icons', () => {
  const icon = (name, more) => props({ type: 'iconButton', icon: name, ...more }).icon?.name;
  it('are the nearest that there are', () => {
    expect(['Add', 'DeleteOutlined', 'local_cafe', 'Style', 'GlassCup', 'DeleteSweep', 'NavigateNext', 'AccessTime', 'mdi:shopping-cart'].map((name) => icon(name))).toEqual(['Add', 'Delete', 'LocalCafe', 'Layers', 'LocalDrink', 'Delete', 'ChevronRight', 'Schedule', 'ShoppingCart']);
    expect(['Flip', 'Cached', 'KeyboardArrowDown', 'ShoppingBasket'].map((name) => icon(name))).toEqual(['Autorenew', 'Autorenew', 'ExpandMore', 'ShoppingCart']);
    expect(icon('Xyz', { label: 'Delete all' })).toBe('Delete');
    // (None is better than one that says something else.)
    expect(icon('Xyz', { label: 'Turn the card' })).toBe(undefined);
    expect(props({ type: 'button', icon: 'Xyz', text: 'Delete all' }).icon).toBe(undefined);
    expect(icon('\u{1F964}')).toBe(undefined);
    // (The module itself always gets one.)
    expect(projectFrom({ 'module.json': '{"name":"Zzz","icon":"Qqq"}' }, { icons: ICONS }).project.icon.name).toBe('Extension');
  });
});

describe('nobody is harmed by an answer', () => {
  const ALL = [null, true, 7, 'x', '', [], {}, [null], [[]], { kind: {} }, '__proto__', 'constructor', -1, 1e99, '{', "'", '{{{', 'x'.repeat(3000), ['a', { b: 1 }], { parts: {} }, '\u0000', '))(('];
  it('whatever stands where', () => {
    // (The same every time.)
    let seed = 7;
    const pick = (list) => list[(seed = (seed * 48271) % 2147483647) % list.length];
    const swapped = (value) => {
      if (pick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]) === 0) return pick(ALL);
      if (Array.isArray(value)) return value.map(swapped);
      return value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, v]) => [pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) === 1 ? pick(['__proto__', 'constructor', 'x(', '', 'note', 'type', 'name', 'a b']) : key, swapped(v)])) : value;
    };
    const given = [answer('pays.sonnet'), WATER, answer('packing.haiku')].map((text) => filesIn(text).files);
    for (let i = 0; i < 120; i++) {
      const now = Object.fromEntries(Object.entries(given[i % 3]).map(([name, text]) => [name, name.endsWith('.json') ? JSON.stringify(swapped(JSON.parse(text))) : text]));
      const { project } = projectFrom(now, { icons: ICONS, languages: ['en'] });
      expect(tidy(project)).toEqual(project);
      problemsOf(project);
    }
    expect({}.kind).toBe(undefined);
  });
  it('however deep or broken it is', () => {
    const deep = '{"parts":['.repeat(3000);
    expect(projectFrom({ 'main.json': deep }, {}).project.screens.main).toBeTruthy();
    expect(projectFrom({ 'main.json': `{"parts":${'[{"type":"row","parts":'.repeat(2000)}[]${'}]'.repeat(2000)}}` }, {}).project.screens.main).toBeTruthy();
    expect(projectFrom({ 'main.json': '{"title":"x"}', 'main.js': `${'('.repeat(20000)}` }, {}).project.logic.main.use).toBe('code');
    expect(notes(projectFrom({ 'kit.js': 'export const when = 1;', 'page.js': 'x', 'app.css': 'b{}', 'week.js': 'const week = 1;', 'gone.js': "when.opens(() => {" }, {}))).toEqual(['kit.js : Skipped: generated automatically', 'page.js : Skipped: generated automatically', 'gone.js : Screen “gone” not found']);
  });
  it('that stops in the middle', () => {
    for (let at = 100; at < WATER.length; at += 97) {
      const { files: some } = filesIn(WATER.slice(0, at));
      const { project } = projectFrom(some, { icons: ICONS, languages: ['en'] });
      expect(tidy(project)).toEqual(project);
    }
    const { files: some } = filesIn(WATER.slice(0, WATER.indexOf('"type": "chart"')));
    const found = projectFrom(some, { icons: ICONS, languages: ['en'] });
    expect(notes(found)).toEqual(['main.json : File incomplete']);
    expect(parts(found).length).toBeGreaterThan(2);
  });
});
