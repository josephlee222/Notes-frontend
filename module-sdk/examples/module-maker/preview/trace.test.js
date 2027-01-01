import { beforeEach, describe, expect, it, vi } from 'vitest';
import { b, data_, n as num, project as water, savedAs, txt, under, words } from '../blocks/testing.js';
import { marks } from '../code/marks.js';
import { prepare } from '../code/transform.js';
import { addScreen, newPart, putPart, setFile, setLogic } from '../model/project.js';
import { makeRun } from './run.js';
import { makeTrace } from './trace.js';

const blocks = savedAs(
  under(b('when_pressed', { PART: 'add' }), b('change_data', { DATA: 'glasses', BY: num(1) }), b('if', { IF0: b('compare', { A: data_('glasses'), OP: '>=', B: data_('goal') }), DO0: [b('say', { TEXT: words('Done') })] })),
  under(b('when_opens'), b('set_data', { DATA: 'draft', VALUE: txt('Hi') })),
);
const CODE = `import { when, data } from './kit.js';
import { later } from './shared.js';
when.pressed('add', async () => {
  data.glasses += 1;
  await later();
  for (const book of data.books) {
    data.goal = 1;
  }
});
when.every(5, () => {
  data.glasses += 1;
});
when.pressed('add', () => {
  data.goal = 3;
});
function tick() {
  data.loud = true;
}
`;
const inBlocks = setLogic(water(), 'main', { use: 'blocks', blocks });
const inCode = setLogic(setLogic(water(), 'main', { use: 'code', text: CODE }), 'shared', { use: 'code', text: 'export function later() {\n  return 4;\n}\n' });
const runOf = (project) => makeRun(project, { place: 'page', language: 'en', kit: '', styles: '', prepare, marks });
/** The number of a mark: 'main.js:4 do'. */
const at = (run, where) => {
  const n = run.sites.findIndex((site) => `${site.path}:${site.line} ${site.kind}` === where);
  if (n < 0) throw new Error(where);
  return n;
};
const N = (v) => ({ kind: 'number', v });
const YES = { kind: 'yesno', v: true };

let trace;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  trace = makeTrace({ still: () => false, seen: () => true });
  return () => (trace.stop(), vi.useRealTimers());
});
const told = () => trace.state.events.map((event) => (event.line ? '---' : [`${event.text}${event.times > 1 ? ` ×${event.times}` : ''}`, ...event.steps.map(({ text, says }) => `${text}${says && ` ${says}`}`)]));
const lit = (file = 'main.js') => [...(trace.state.lit.get(file) || [])];
const ran = (file = 'main.js') => Object.fromEntries([...(trace.state.ran.get(file) || [])].map(([key, { says }]) => [key, says]));

describe('what ran, in words', () => {
  it('is an event with the blocks that ran', () => {
    const run = runOf(inBlocks);
    const code = run.scripts.find((one) => one.path === 'main.js').parts.join('');
    const line = (text) => code.split('\n').findIndex((one) => one.includes(text)) + 1;
    const where = (text, kind) => at(run, `main.js:${line(text)} ${kind}`);
    trace.take([[where('pressed', 'start'), 1], [where('glasses +=', 'do'), 1, N(8)], [where('goal)', 'if'), 1, YES], [where('goal)', 'do'), 1]], [], run);
    expect(told()).toEqual([['“Add a glass” was pressed', 'change glasses by 1 = 8', 'if glasses ≥ goal Yes', 'show message “Done”']]);
    expect(trace.state.events[0].steps.map((step) => step.category)).toEqual(['data', 'logic', 'messages']);
    trace.take([[where('opens', 'start'), 1], [where('draft', 'do'), 1, { kind: 'text', v: 'Hi' }]], [], run);
    expect(told().at(-1)).toEqual(['The screen “Main screen” opened', 'set draft to “Hi” = “Hi”']);
  });
  it('is the line in code, with the turns of a loop', () => {
    const run = runOf(inCode);
    const start = at(run, 'main.js:3 start');
    trace.take([[start, 1], [at(run, 'main.js:4 do'), 1, N(4)], [at(run, 'main.js:5 do'), 1], [at(run, 'shared.js:1 start'), 1], [at(run, 'shared.js:2 do'), 1, N(4)]], [], run);
    // (What comes after an await is told later, and here a timer ran meanwhile.)
    trace.take([[at(run, 'main.js:10 start'), 1], [at(run, 'main.js:11 do'), 1, N(5)], [at(run, 'main.js:6 loop'), 1], [at(run, 'main.js:6 turn'), 2], [at(run, 'main.js:7 do'), 2, N(1)]], [], run);
    expect(told()).toEqual([
      ['“Add a glass” was pressed', 'data.glasses += 1; = 4', 'await later();', 'return 4; = 4', 'for (const book of data.books) { 2×', 'data.goal = 1; = 1'],
      ['Every 5 seconds', 'data.glasses += 1; = 5'],
    ]);
  });
  it('counts the same one again right after', () => {
    const run = runOf(inCode);
    const tick = (v) => trace.take([[at(run, 'main.js:10 start'), 1], [at(run, 'main.js:11 do'), 1, N(v)]], [], run);
    for (const v of [1, 2, 3]) tick(v);
    expect(told()).toEqual([['Every 5 seconds ×3', 'data.glasses += 1; = 3']]);
  });
  it('is one event where several things are done then', () => {
    const run = runOf(inCode);
    const both = [[at(run, 'main.js:3 start'), 1], [at(run, 'main.js:4 do'), 1, N(4)], [at(run, 'main.js:13 start'), 1], [at(run, 'main.js:14 do'), 1, N(3)]];
    trace.take(both, [], run);
    expect(told()).toEqual([['“Add a glass” was pressed', 'data.glasses += 1; = 4', 'data.goal = 3; = 3']]);
    trace.take(both, [], run);
    expect(told()).toEqual([['“Add a glass” was pressed ×2', 'data.glasses += 1; = 4', 'data.goal = 3; = 3']]);
  });
  it('knows a function that nothing of ours has called', () => {
    const run = runOf(inCode);
    trace.take([[at(run, 'main.js:16 start'), 1], [at(run, 'main.js:17 do'), 1, YES]], [], run);
    expect(told()).toEqual([['tick() ran', 'data.loud = true; = Yes']]);
  });
  it('says when nothing comes of a press', () => {
    let p = putPart(inCode, { ...newPart(inCode, 'button', { text: 'Save' }), name: 'save' }, { screen: 'main' });
    p = putPart(p, { ...newPart(p, 'card'), name: 'card' }, { screen: 'main' });
    p = addScreen(p, 'page', 'Settings').project;
    p = putPart(p, { ...newPart(p, 'button', { text: 'Go', opens: 'settings' }), name: 'go' }, { screen: 'main' });
    const run = runOf(p);
    const press = (...parts) => trace.take([], [{ parts, enter: false }], run);
    press('add');
    press('go');
    press('card');
    press('title', 'card'); // (a field is there to write in)
    expect(told()).toEqual([]);
    press('save', 'card');
    trace.take([], [{ parts: ['about'], isBar: true }, { parts: ['search'], isBar: true }], run);
    trace.take([], [{ parts: ['title'], enter: true }], run);
    expect(trace.state.events.map(({ text, hint }) => [text, hint])).toEqual([['“Save” was pressed', 'save'], ['“About” was pressed', 'about'], ['Enter in “A new book”', 'title']]);
  });
  it('keeps the last 40, and a line where it started again', () => {
    const run = runOf(inCode);
    for (let i = 0; i < 30; i++) {
      trace.take([[at(run, 'main.js:3 start'), 1]], [], run);
      trace.take([[at(run, 'main.js:10 start'), 1]], [], run);
    }
    expect(trace.state.events).toHaveLength(40);
    trace.begin(run);
    trace.begin(run);
    expect(told().slice(-2)).toEqual([['Every 5 seconds'], '---']);
    trace.clear();
    expect(trace.state.events).toEqual([]);
  });
});

describe('what lights up', () => {
  const first = (run) => [[at(run, 'main.js:3 start'), 1], [at(run, 'main.js:4 do'), 1, N(4)], [at(run, 'main.js:5 do'), 1]];
  it('goes from one to the next, and off', () => {
    const run = runOf(inCode);
    trace.take(first(run), [], run);
    expect([lit(), ran()]).toEqual([[3], {}]);
    vi.advanceTimersByTime(221);
    expect([lit(), ran()]).toEqual([[3, 4], { 4: '= 4' }]);
    vi.advanceTimersByTime(700);
    expect(lit()).toEqual([4, 5]);
    vi.advanceTimersByTime(1000);
    expect([lit(), ran()]).toEqual([[], { 4: '= 4' }]);
    expect(vi.getTimerCount()).toBe(0);
    trace.take(first(run).slice(0, 1), [], run);
    expect(ran()).toEqual({}); // (it begins again)
  });
  it('is never more than a moment behind', () => {
    const many = setLogic(water(), 'main', { use: 'code', text: `import { when } from './kit.js';\nwhen.pressed('add', () => {\n${'  go();\n'.repeat(200)}});` });
    const run = runOf(many);
    trace.take(run.sites.map((_, i) => [i, 1]), [], run);
    expect(lit().length).toBe(151); // (all but 50 at once)
    const ends = [];
    for (let ms = 0; ms < 1600; ms += 10) {
      vi.advanceTimersByTime(10);
      if (lit().includes(202)) ends.push(Date.now());
      if (ms === 1000) trace.take([[1, 1]], [], run); // (more comes meanwhile)
    }
    expect(ends[0]).toBeLessThanOrEqual(1500);
  });
  it('stays as it is for those who want nothing to move', () => {
    trace = makeTrace({ still: () => true, seen: () => true });
    const run = runOf(inCode);
    trace.take(first(run).slice(0, 2), [], run);
    trace.take(first(run).slice(2), [], run);
    expect([lit(), ran(), vi.getTimerCount()]).toEqual([[3, 4, 5], { 4: '= 4' }, 0]);
    trace.take([[at(run, 'main.js:10 start'), 1]], [], run);
    expect(lit()).toEqual([10]);
  });
  it('waits for nothing while nobody sees it', () => {
    let seen = true;
    trace = makeTrace({ still: () => false, seen: () => seen });
    const run = runOf(inCode);
    trace.take(first(run), [], run);
    seen = false;
    trace.take([[at(run, 'main.js:10 start'), 1], [at(run, 'main.js:11 do'), 1, N(5)]], [], run);
    expect([lit(), ran(), vi.getTimerCount()]).toEqual([[], { 4: '= 4', 11: '= 5' }, 0]);
  });
  it('keeps what stands beside a file for as long as that is as it was', () => {
    const run = runOf(inCode);
    trace.begin(run);
    trace.take([...first(run), [at(run, 'shared.js:1 start'), 1], [at(run, 'shared.js:2 do'), 1, N(4)]], [], run);
    vi.advanceTimersByTime(5000);
    trace.begin(runOf({ ...inCode }));
    expect([ran(), ran('shared.js')]).toEqual([{ 4: '= 4' }, { 2: '= 4' }]);
    trace.begin(runOf(setLogic(inCode, 'main', { use: 'code', text: `${CODE}\n` })));
    expect([ran(), ran('shared.js')]).toEqual([{}, { 2: '= 4' }]);
  });
});

it('says nothing of a block that takes several steps but that it ran', () => {
  const p = setLogic(water(), 'main', { use: 'blocks', blocks: savedAs(under(b('when_pressed', { PART: 'remove' }), b('remove_thing', { THING: b('name', { USE: 'item' }), DATA: 'books' }))) });
  const run = runOf(p);
  trace.take(run.sites.map((site, i) => [i, 1, ...(site.kind === 'start' ? [] : [N(0)])]), [], run);
  expect(told()).toEqual([['“Delete” was pressed', expect.stringMatching(/^remove item from books/)]]);
  if (run.sites.length > 2) expect(told()[0][1]).toBe('remove item from books');
});
it('tells blocks with the same id in two screens apart', () => {
  const run = runOf(setLogic(inBlocks, 'book', inBlocks.logic.main));
  const n = at(run, `book.js:${run.sites.find((site) => site.path === 'book.js' && site.kind === 'do').line} do`);
  trace.take([[run.sites[n].root, 1], [n, 1, N(4)]], [], run);
  expect(told()).toEqual([['“Add a glass” was pressed', 'change glasses by 1 = 4']]);
});
it('gets along with a file of its own', () => {
  const p = setFile(inCode, 'sums.js', 'export function add(a) {\n  return a + 1;\n}');
  const made = runOf(setLogic(p, 'main', { use: 'code', text: "import { add } from './sums.js';\nadd(1);" }));
  trace.take([[at(made, 'sums.js:1 start'), 1], [at(made, 'sums.js:2 do'), 1, N(2)]], [], made);
  expect(told()).toEqual([['add() ran', 'return a + 1; = 2']]);
});
