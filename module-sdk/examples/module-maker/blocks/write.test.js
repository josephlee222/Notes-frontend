// @vitest-environment jsdom
// What the code of blocks does when it runs, with names, functions, questions and things that are gone.
import { parse } from 'acorn';
import { describe, expect, it } from 'vitest';
import { newPart, putPart, renameData, renamePart, renameScreen, setLogic } from '../model/project.js';
import { putMadeUp, withMadeUp } from '../model/testing.js';
import { textsInCode } from '../model/words.js';
import { codeFrom } from './generate.js';
import { b, data_, item, n, project, run, savedAs, txt, under, words } from './testing.js';

const P = project();
const make = (tops, { p = P, name = 'main' } = {}) => {
  const out = codeFrom(savedAs(...tops), { project: p, name });
  parse(out.code, { ecmaVersion: 'latest', sourceType: 'module' });
  return out;
};
const pressed = (...blocks) => under(b('when_pressed', { PART: 'remove' }), ...blocks);
/** What the blocks do when the second book is pressed. */
async function doing(blocks, options) {
  const out = make([pressed(...blocks)], options);
  const world = await run(out.code, options);
  await world.press('remove', world.data.books[1], 1);
  return { ...world, code: out.code, problems: out.problems.map((p) => p.text) };
}
const valueOf = async (block, options) => (await doing([b('log', { VALUE: block })], options)).did.at(-1)[1];
const error = (world) => world.did.filter(([name]) => name === 'error');

describe('lists', () => {
  it('lose, gain and count things', async () => {
    const w = await doing([
      b('remove_thing', { THING: item(), DATA: 'books' }),
      b('add_thing', { DATA: 'books', FIELD_title: data_('draft'), FIELD_pages: txt('12') }, { extraState: { fields: ['title', 'pages'] } }),
      b('add_value', { VALUE: txt('9'), DATA: 'week' }),
      b('remove_at', { N: n(1), DATA: 'week' }),
      b('keep_last', { N: n(2), DATA: 'week' }),
    ]);
    expect(w.data.books.map(({ title, done, pages }) => [title, done, pages])).toEqual([['Snow Country', true, 175], ['Momo', false, 12]]);
    expect([...w.data.week]).toEqual([7, 9]);
  });
  it('give a text back only once where it is there twice', async () => {
    const w = await run(make([under(b('when_pressed', { PART: 'cross' }), b('remove_thing', { THING: item(), DATA: 'tags' }))]).code);
    w.data.tags.push('tea');
    await w.press('cross', 'tea', 0);
    expect([...w.data.tags]).toEqual(['milk', 'tea']);
  });
  it('put back what was removed', async () => {
    const w = await doing([b('remove_undo', { THING: item(), DATA: 'books', TEXT: words('{title} is gone') })]);
    expect(w.data.books).toHaveLength(1);
    w.did[0][2].undo();
    expect(w.data.books.map((one) => one.title)).toEqual(['Snow Country', 'Kitchen']);
  });
  it('are looked through', async () => {
    const books = () => data_('books');
    expect(await valueOf(b('count', { LIST: b('where', { LIST: books(), FIELD: 'done', VALUE: b('yes_no', { YES: 'true' }) }) }))).toBe(1);
    expect(await valueOf(b('field', { FIELD: 'title', THING: b('find', { LIST: books(), FIELD: 'pages', VALUE: n(152) }) }))).toBe('Kitchen');
    expect(await valueOf(b('field', { FIELD: 'title', THING: b('find', { LIST: books(), FIELD: 'pages', VALUE: n(1) }) }))).toBe(undefined);
    expect(await valueOf(b('count', { LIST: b('filter', { VAR: 'book', LIST: books(), TEST: b('compare', { A: b('field', { FIELD: 'pages', THING: item('book') }), OP: '>', B: n(160) }) }) }))).toBe(1);
    expect(await valueOf(b('total_of', { WHAT: 'max', FIELD: 'pages', LIST: books() }))).toBe(175);
    expect(await valueOf(b('total_of', { WHAT: 'sum', FIELD: 'pages', LIST: books() }))).toBe(327);
    expect(await valueOf(b('at', { N: n(2), LIST: data_('week') }))).toBe(8);
    expect(await valueOf(b('at', { N: data_('glasses'), LIST: data_('week') }))).toBe(7);
    expect(await valueOf(b('join_list', { LIST: b('fields_of', { FIELD: 'title', LIST: b('sorted', { LIST: books(), FIELD: 'title', DOWN: '' }) }), BY: txt(' + ') }))).toBe('Kitchen + Snow Country');
  });
  it('change a thing that has to be found first, when it is there', async () => {
    const found = (pages) => b('find', { LIST: data_('books'), FIELD: 'pages', VALUE: n(pages) });
    const w = await doing([b('set_field', { FIELD: 'title', THING: found(175), VALUE: txt('New') }), b('switch_field', { FIELD: 'done', THING: found(1) }), b('change_field', { FIELD: 'pages', THING: item(), BY: n(-2) })]);
    expect(w.data.books.map(({ title, pages }) => [title, pages])).toEqual([['New', 175], ['Kitchen', 150]]);
    expect(w.code).toContain('const found2 = ');
  });
  it('change a thing that is kept under a name without looking for it again', () => {
    const named = (USE) => b('name', { USE });
    const set = (USE) => b('set_field', { FIELD: 'pages', THING: named(USE), VALUE: n(7) });
    const { code } = make([under(b('when_pressed', { PART: 'read' }), b('remember', { VAR: 'book', VALUE: b('given') }), set('book'), b('remember', { VAR: 'first', VALUE: b('one_of', { WHICH: 'first', LIST: data_('books') }) }), set('first'))], { name: 'book' });
    expect(code).toContain('const book = given();\n  book.pages = 7;\n  const first = ');
    expect(code).toMatch(/if \((\w+)\) \1\.pages = 7;/);
  });
});

describe('what goes round', () => {
  it('goes as often as it says at the start, whatever happens in it', async () => {
    const more = (DATA, by) => b('change_data', { DATA, BY: n(by) });
    const grows = await doing([b('repeat', { N: data_('glasses'), DO: [more('glasses', 1)] })]);
    expect([grows.data.glasses, grows.code.match(/const times = .*/)[0]]).toEqual([6, 'const times = data.glasses;']);
    expect((await doing([b('repeat', { N: data_('glasses'), DO: [more('goal', 1)] })])).code).toContain('i < data.glasses;');
    const added = await doing([b('count_up', { VAR: 'i', FROM: n(1), TO: b('count', { LIST: data_('week') }), DO: [b('add_value', { VALUE: n(1), DATA: 'week' })] })]);
    expect([...added.data.week]).toEqual([6, 8, 7, 1, 1, 1]);
    const each = await doing([b('for_each', { VAR: 'one', LIST: data_('week'), DO: [b('wait', { N: n(0) }), b('log', { VALUE: item('one') })] })]);
    expect([each.did.length, each.code.includes('of [...data.week]')]).toEqual([3, true]);
  });
  it('takes nothing away that has no number', async () => {
    expect([...(await doing([b('remove_at', { N: n(0), DATA: 'week' })])).data.week]).toEqual([6, 8, 7]);
    const none = b('maths', { A: data_('glasses'), OP: '-', B: n(3) });
    expect([...(await doing([b('remove_at', { N: none, DATA: 'week' })])).data.week]).toEqual([6, 8, 7]);
    expect([...(await doing([b('remove_at', { N: data_('glasses'), DATA: 'week' })])).data.week]).toEqual([6, 8]);
  });
  it('picks the one that goes once, and not for each', async () => {
    const w = await doing([b('remove_undo', { THING: b('one_of', { WHICH: 'pick', LIST: data_('books') }), DATA: 'books', TEXT: words('Gone') })]);
    expect([w.data.books.length, w.code.match(/pick\(/g).length]).toEqual([1, 1]);
  });
});

describe('names', () => {
  const keep = (VAR, VALUE) => b('remember', { VAR, VALUE });
  it('are made where they are first given, and only changed after that', async () => {
    const w = await doing([keep('total', n(0)), b('for_each', { VAR: 'book', LIST: data_('books'), DO: [keep('total', b('maths', { A: item('total'), OP: '+', B: b('field', { FIELD: 'pages', THING: item('book') }) }))] }), b('log', { VALUE: item('total') })]);
    expect(w.did).toEqual([['log', 327]]);
    expect(w.code).toContain('let total = 0;');
    expect(w.code).toContain('total = total + book.pages;');
  });
  it('are known after an if when they were given in it', async () => {
    const w = await doing([b('if', { IF0: data_('loud'), DO0: [keep('word', txt('LOUD'))], ELSE: [keep('word', txt('quiet'))] }, { extraState: { else: true } }), b('log', { VALUE: item('word') })]);
    expect(w.did).toEqual([['log', 'quiet']]);
    expect(w.code).toContain('let word;');
  });
  it('of two questions are two, and a loop may be called like what it goes through', async () => {
    const asks = (text) => b('ask_text', { TITLE: words(text), START: txt(''), VAR: 'answer', DO: [b('say', { TEXT: words('{answer}!') })] });
    const w = await doing([asks('One?'), asks('Two?'), b('for_each', { LIST: b('split', { TEXT: b('field', { FIELD: 'title', THING: item() }), BY: txt('c') }), VAR: 'item', DO: [b('say', { TEXT: words('Part {item}') })] })], { answers: { ask: 'yes' } });
    expect(w.did.filter(([name]) => name === 'toast')).toEqual([['toast', '{answer}!', { answer: 'yes' }], ['toast', '{answer}!', { answer: 'yes' }], ['toast', 'Part {item}', { item: 'Kit' }], ['toast', 'Part {item}', { item: 'hen' }]]);
    expect(w.code).toContain("toast('{answer}!', { answer: answer2 });");
  });
  it('that the kit or the browser has too do no harm', async () => {
    const w = await doing([keep('first', n(1)), keep('Math', n(4)), keep('data', n(2)), keep('add a glass', n(3)), b('log', { VALUE: b('one_of', { WHICH: 'first', LIST: data_('week') }) }), b('log', { VALUE: b('of_number', { HOW: 'sqrt', A: item('Math') }) })]);
    expect(w.did).toEqual([['log', 6], ['log', 2]]);
    expect(w.code).toContain('first as first_');
  });
  it('that are not there are a problem', () => {
    const out = make([under(b('when_pressed', { PART: 'add' }), b('log', { VALUE: item() }), b('say', { TEXT: words('{nobody} of {goal}') }), b('log', { VALUE: b('sum', { SUM: 'goal - nobody' }) }), b('log', { VALUE: b('sum', { SUM: 'goal -' }) }))]);
    expect(out.problems.map((p) => p.block.split('-')[0])).toEqual(['name', 'words', 'sum', 'sum']);
  });
});

describe('sums and texts', () => {
  const sum = (SUM) => b('sum', { SUM });
  it('work out the same as in the layout', async () => {
    const all = { 'goal - glasses': 5, '(glasses + 1) * 2 - -1': 9, 'glasses < goal and not loud': true, 'if(glasses > 2, "many", "few")': 'many', 'glasses = 3 ? 1 : 2': 1, 'count(books)': 2, 'week[0] + week[2]': 13, 'item.pages + 1': 153, 'title contains "KIT"': true, '"a" + (1 + 2)': 'a3', 'round(goal / glasses, 2)': 2.67, 'plural(glasses, "glass", "glasses")': 'glasses', '"3" = glasses': true, 'draft = nothing': false, 'dateText(draft)': 'Momo' };
    for (const [one, out] of Object.entries(all)) if (one !== 'dateText(draft)') expect([one, await valueOf(sum(one))]).toEqual([one, out]);
  });
  it('join what is there, with or without quotes in it', async () => {
    const join = (...items) => b('join', Object.fromEntries(items.map((one, i) => [`ITEM${i}`, one])), { extraState: { items: items.length } });
    expect(await valueOf(join(data_('glasses'), txt(' of '), data_('goal')))).toBe('3 of 8');
    expect(await valueOf(join(data_('glasses'), data_('goal'), txt("'s // `$x`")))).toBe("38's // `$x`");
    expect(await valueOf(join(txt('${'), b('maths', { A: n(1), OP: '+', B: n(2) }), txt('}')))).toBe('${3}');
    expect(await valueOf(join(txt('"'), b('maths', { A: n(1), OP: '+', B: n(2) })))).toBe('"3');
    expect(await valueOf(join(b('find', { LIST: data_('books'), FIELD: 'title', VALUE: txt('?') }), txt('!')))).toBe('!');
  });
  it('stay texts, whatever is written in them', async () => {
    const evil = "'); log('x'); // ${ ` \\ \u2028 </script> \n {";
    const w = await doing([b('log', { VALUE: txt(evil) }), b('log', { VALUE: b('join', { ITEM0: txt(evil), ITEM1: data_('glasses') }, { extraState: { items: 2 } }) }), b('say', { TEXT: words(evil) })]);
    expect(w.did).toEqual([['log', evil], ['log', `${evil}3`], ['toast', evil]]);
  });
  it('in names, comments and choices get nowhere either', () => {
    const bad = "x'); evil(); ('";
    const out = make([
      under(b('when_pressed', { PART: bad }, { icons: { comment: { text: `hi\u2028evil();\nevil();` } } }), b('remember', { VAR: bad, VALUE: n('evil()') }), b('if', { IF0: b('compare', { A: n(1), OP: '; evil()', B: n(2) }), DO0: [b('go', { SCREEN: bad })] }), b('set_data', { DATA: bad, VALUE: n(1) }), b('set_field', { FIELD: bad, THING: item(bad), VALUE: n(1) })),
      under(b('when_every', { N: 'evil()', UNIT: 'evil()' }), b('back')),
    ]);
    const calls = [];
    JSON.stringify(parse(out.code, { ecmaVersion: 'latest', sourceType: 'module' }), (key, value) => (value?.type === 'CallExpression' && calls.push(value.callee.name || value.callee.object?.name), value));
    expect(calls).not.toContain('evil');
    expect(out.code).toContain('// evil();');
  });
  it('are found for the translations', () => {
    const out = make([pressed(
      b('say', { TEXT: words("It's {title}") }), b('if', { IF0: b('ask_yes', { TITLE: words('Sure?'), OK: words('Yes, do') }), DO0: [b('stop')] }), b('note_new', { TITLE: words('A note'), TEXT: txt('as it is'), LABEL: txt('Food') }),
      b('choose', { TITLE: words('Which?'), LIST: b('list', { ITEM0: words('Small'), ITEM1: words('Large') }), VAR: 'size', DO: [b('tell', { TITLE: words('You took {size}'), TEXT: words('Good.') })] }),
      b('log', { VALUE: b('several', { N: b('count', { LIST: b('where', { LIST: data_('books'), FIELD: 'title', VALUE: txt('x') }) }), ONE: '{n} book', TEXT: '{n} books' }) }), b('set_prop', { PROP: 'text', PART: 'add', VALUE: words('More') }),
    )]);
    expect(textsInCode(out.code).sort()).toEqual(["It's {title}", 'Sure?', 'Yes, do', 'A note', 'Which?', 'Small', 'Large', 'You took {size}', 'Good.', '{n} books', 'More'].sort());
  });
});

describe('what is chosen', () => {
  const LIST = b('list', { ITEM0: words('Small'), ITEM1: words('Large') });
  const isLarge = (A) => b('if', { IF0: b('compare', { A, OP: '=', B: words('Large') }), DO0: [b('say', { TEXT: words('Large') })] });
  it('is compared as it is kept, and not as it is translated', () => {
    const { code } = make([pressed(b('choose', { TITLE: words('Which?'), LIST, VAR: 'size', DO: [isLarge(item('size'))] }), b('if', { IF0: b('compare', { A: data_('draft'), OP: '=', B: words('Hello') }), DO0: [b('stop')] }))]);
    expect(code).toContain("if (size === 'Large') toast('Large');");
    expect(code).toContain("data.draft === t('Hello')");
  });
  it('goes into the data of a Choice as it is there', () => {
    const p = putPart(project(), { ...newPart(project(), 'choice', { options: ['Small', 'Large'], data: 'draft' }), name: 'size' }, { screen: 'main' });
    const { code } = make([pressed(b('set_data', { DATA: 'draft', VALUE: words('Large') }), b('set_data', { DATA: 'draft', VALUE: words('Else') }), isLarge(data_('draft')))], { p });
    expect(code).toContain("data.draft = 'Large';");
    expect(code).toContain("data.draft = t('Else');");
    expect(code).toContain("data.draft === 'Large'");
  });
});

describe('what has to wait', () => {
  it('goes on in order', async () => {
    const w = await doing([
      b('if', { IF0: b('not', { A: b('ask_yes', { TITLE: words('Sure?'), OK: words('OK') }) }), DO0: [b('say', { TEXT: words('Then not') }), b('stop')] }),
      b('choose', { TITLE: words('Which?'), LIST: b('list', { ITEM0: words('Small'), ITEM1: words('Large') }), VAR: 'size', DO: [b('if', { IF0: b('compare', { A: item('size'), OP: '=', B: words('Large') }), DO0: [b('say', { TEXT: words('{size} it is') })] })] }),
    ], { answers: { confirm: true, choose: 'Large' } });
    expect(w.did.map(([name, text]) => [name, text])).toEqual([['confirm', 'Sure?'], ['choose', 'Which?'], ['toast', '{size} it is']]);
  });
  it('can be how long it waits', async () => {
    const w = await doing([b('wait', { N: b('maths', { A: b('notes_count'), OP: '*', B: n(0) }) }), b('say', { TEXT: words('Done') })], { notes: [{ id: 'n' }] });
    expect(w.did.map(([name]) => name)).toEqual(['notes.list', 'toast']);
  });
  it('can fail', async () => {
    const w = await doing([b('try', { DO: [b('code', { CODE: "throw Object.assign(new Error('no'), { code: 'offline' })" })], ELSE: [b('log', { VALUE: b('went_wrong') })] }), b('try', { DO: [b('code', { CODE: 'null.x' })] })]);
    expect(typeof w.did[0][1]).toBe('string');
    expect(w.did[0][1]).not.toBe('');
    expect(error(w)).toHaveLength(1);
  });
  it('is no good in a condition for each thing', () => {
    const out = make([pressed(b('log', { VALUE: b('filter', { VAR: 'x', LIST: data_('books'), TEST: b('ask_yes', { TITLE: words('This?'), OK: words('OK') }) }) }))]);
    expect(out.problems.map((p) => p.level)).toEqual(['error']);
  });
  it('works for notes', async () => {
    const all = [{ id: 'n1', title: 'One', tags: ['Travel'] }, { id: 'n2', title: 'Two', tags: [] }];
    const w = await doing([
      b('for_each', { VAR: 'page', LIST: b('notes_find', { LABEL: txt('Travel'), QUERY: txt('') }), DO: [b('note_append', { TEXT: txt('!'), NOTE: item('page') }), b('note_label', { HOW: 'add_labels', LABEL: txt('Seen'), NOTE: item('page') })] }),
      b('note_open', { NOTE: b('one_of', { WHICH: 'first', LIST: b('notes_find', { LABEL: txt(''), QUERY: txt('x') }) }) }),
      b('note_remind', { NOTE: b('note_beside'), DAY: b('day', { DAY: '2027-02-03' }), TIME: '08:30' }),
      b('log', { VALUE: b('labels_all') }), b('log', { VALUE: b('note_get', { WHAT: 'content', NOTE: b('note_beside') }) }),
    ], { notes: all, note: { id: 'n9', content: 'Text', title: 'Here' } });
    expect(w.did.filter(([name]) => /change|updateMany|openNote|log/.test(name))).toEqual([
      ['notes.change', 'n1', { content: 'old\n!' }], ['notes.updateMany', ['n1'], { add_labels: ['Seen'] }], ['notes.change', 'n2', { content: 'old\n!' }], ['notes.updateMany', ['n2'], { add_labels: ['Seen'] }],
      ['ui.openNote', 'n1'], ['log', ['Travel', 'Food']], ['log', 'Text'],
    ]);
    expect(w.did.find(([name]) => name === 'notes.update')).toEqual(['notes.update', 'n9', { reminder_at: new Date('2027-02-03T08:30').toISOString() }]);
  });
});

describe('blocks of their own', () => {
  const makeThree = [
    under(b('when_pressed', { PART: 'add' }), b('run', { NAME: 'outer' }), b('log', { VALUE: b('result', { NAME: 'twice', ARG0: n(4) }, { extraState: { inputs: ['x'] } }) })),
    under(b('function', { NAME: 'outer' }), b('run', { NAME: 'inner' })),
    under(b('function', { NAME: 'inner' }), b('wait', { N: n(0) }), b('log', { VALUE: txt('in') })),
    under(b('function', { NAME: 'twice', IN0: 'x' }, { extraState: { inputs: 1 } }), b('give_back', { VALUE: b('maths', { A: item('x'), OP: '*', B: n(2) }) })),
  ];
  it('wait when one that they use does', async () => {
    const out = make(makeThree);
    expect(out.problems).toEqual([]);
    expect(out.code).toMatch(/async function outer\(\) \{\n {2}await inner\(\);/);
    expect(out.code).toMatch(/\nfunction twice\(x\)/);
    const w = await run(out.code);
    await w.press('add');
    expect(w.did).toEqual([['log', 'in'], ['log', 8]]);
  });
  it('are shared between screens, from blocks and from code', async () => {
    const shared = savedAs(...makeThree.slice(1));
    const p = setLogic(P, 'shared', { use: 'blocks', blocks: shared });
    const file = codeFrom(shared, { project: p, name: 'shared' });
    expect(file.functions).toEqual(['outer', 'inner', 'twice']);
    const out = make([makeThree[0]], { p });
    expect(out.code).toContain("import { outer, twice } from './shared.js';");
    expect(out.code).toContain('await outer();');
    const w = await run(out.code, { shared: (await run(file.code)).exports });
    await w.press('add');
    expect(w.did.at(-1)).toEqual(['log', 8]);
    const asCode = setLogic(P, 'shared', { use: 'code', text: 'export async function outer() {}\nexport const twice = (x) => x * 2;' });
    expect(make([makeThree[0]], { p: asCode }).problems).toEqual([]);
    expect(make([makeThree[0]], { p: asCode }).code).toContain('await outer();');
  });
  it('can be code', async () => {
    const w = await doing([b('code', { CODE: "const many = count(data.books)\nawait notes.get(item.id)" }), b('code', { CODE: "toast(`${many} books`); // all" }), b('log', { VALUE: b('code_value', { CODE: 'many > 1 ? "several" : "one"' }) })]);
    expect(w.problems).toEqual([]);
    expect(w.did.slice(1)).toEqual([['toast', '2 books'], ['log', 'several']]);
  });
  it('have code that is whole by itself', () => {
    for (const CODE of ['}); evil(); (() => {', 'if (', "import x from 'y'"]) {
      const out = make([pressed(b('code', { CODE }), b('back'))]);
      expect(out.problems).toHaveLength(1);
      expect(out.code).toContain('back();');
    }
    for (const CODE of ['1) + (2', '', 'const x = 1', '1; evil()']) expect([CODE, make([pressed(b('log', { VALUE: b('code_value', { CODE }) }))]).problems.length]).toEqual([CODE, 1]);
  });
});

describe('a project that changes', () => {
  const blocks = savedAs(pressed(b('change_data', { DATA: 'glasses', BY: n(1) }), b('say', { TEXT: words('{glasses} of {goal}') }), b('log', { VALUE: b('sum', { SUM: 'glasses / goal' }) }), b('hide', { PART: 'add' }), b('go', { SCREEN: 'book' })));
  it('keeps its blocks when something gets another name', () => {
    let p = setLogic(P, 'main', { use: 'blocks', blocks });
    p = renameScreen(renamePart(renameData(p, 'glasses', 'cups'), 'add', 'more'), 'book', 'details');
    const out = codeFrom(p.logic.main.blocks, { project: p, name: 'main' });
    expect(out.problems).toEqual([]);
    expect(out.code).toMatchInlineSnapshot(`
      "import { data, go, part, toast, when } from './kit.js';

      when.pressed('remove', () => {
        data.cups += 1;
        toast('{cups} of {goal}');
        console.log(data.goal ? data.cups / data.goal : 0);
        part('more').hide();
        go('details');
      });
      "
    `);
  });
  it('says what is gone', () => {
    const { glasses: _, ...data } = P.data;
    const out = codeFrom(blocks, { project: { ...P, data, screens: { main: { title: '', parts: [], bar: [] } } }, name: 'main' });
    expect(out.problems.filter((p) => p.level === 'error').map((p) => p.text)).toMatchInlineSnapshot(`
      [
        "There is no part called “remove” any more.",
        "There is no data called “glasses” any more.",
        "There is no “glasses” here.",
        "There is no “glasses” here.",
        "There is no part called “add” any more.",
        "There is no screen called “book” any more.",
      ]
    `);
  });
  it('knows the block of each line', () => {
    const { code, lines } = codeFrom(blocks, { project: P, name: 'main' });
    const at = code.split('\n').findIndex((line) => line.includes('toast('));
    expect(lines[at]).toMatch(/^say-/);
  });
  it('knows both blocks of an `if` that is on one line with what it does', () => {
    const say = b('say', { TEXT: words('Done') });
    const inner = b('if', { IF0: data_('loud'), DO0: [say] });
    const outer = b('if', { IF0: data_('loud'), DO0: [inner] });
    const { code, lines, heads } = make([pressed(outer, b('if', { IF0: data_('loud'), DO0: [b('back'), b('back')] }))]);
    const all = code.split('\n');
    const at = all.findIndex((line) => line.includes('toast('));
    expect(all[at]).toBe("    if (data.loud) toast('Done');");
    expect([lines[at], heads]).toEqual([say.id, { [at + 1]: inner.id }]);
    expect(lines[at - 1]).toBe(outer.id);
    expect(code).not.toContain('\0');
  });
});

it('leaves out what lies about, and what is switched off', () => {
  const out = make([b('say', { TEXT: words('Loose') }), b('number', { NUM: 1 }), b('when_pressed', { PART: 'add' }), pressed(b('say', { TEXT: words('Off') }, { disabledReasons: ['x'] }), b('back'))]);
  expect(out.code).not.toMatch(/Loose|Off/);
  expect(out.problems.map((p) => p.level)).toEqual(['hint', 'hint', 'hint']);
});

describe('timers, tabs and boards', () => {
  withMadeUp();
  const all = (...tops) => make(tops, { p: putMadeUp(P) });
  it('run when the time is up, and when a card was moved', async () => {
    const out = all(
      under(b('when_done', { PART: 'rest' }), b('timer_do', { PART: 'rest', HOW: 'reset' }), b('timer_do', { PART: 'rest', HOW: 'start' })),
      under(b('when_moved', { PART: 'board' }), b('log', { VALUE: b('field', { THING: item(), FIELD: 'title' }) }), b('log', { VALUE: item('value') }), b('log', { VALUE: item('before') }), b('open_tab', { PART: 'second' })),
    );
    expect(out.problems).toEqual([]);
    expect(out.code).toContain("when.done('rest', () => {\n  part('rest').reset();\n  part('rest').start();\n});");
    expect(out.code).toContain("when.moved('board', (item, value, before) => {\n  console.log(item.title);\n  console.log(value);\n  console.log(before);\n  part('second').open();\n});");
    const world = await run(out.code);
    await world.fire('done');
    await world.fire('moved', world.data.books[0], 'Done', 'To do');
    expect(world.did).toEqual([['rest.reset'], ['rest.start'], ['log', 'Snow Country'], ['log', 'Done'], ['log', 'To do'], ['second.open']]);
  });
  it('know the thing that a timer in a list is about', () => {
    const p = putPart(putMadeUp(P), { ...newPart(P, 'clock'), name: 'each' }, { screen: 'main', inside: 'list' });
    expect(make([under(b('when_done', { PART: 'each' }), b('log', { VALUE: item() }))], { p }).code).toContain("when.done('each', (item) => {");
  });
  it('say which part is missing', () => {
    expect(all(under(b('when_done', { PART: 'gone' }), b('open_tab', { PART: 'rest2' }))).problems.length).toBeGreaterThan(0);
  });
});
