import { describe, expect, test } from 'vitest';
import { FUNCTIONS } from '../made/functions.js';
import { compile } from '../made/expr.js';
import { newProject } from '../model/project.js';
import { FUNCTION_HELP } from './functionHelp.js';
import { complete, completionsAt, holeAt, insertName, inWords, missingIn, namesAt, valueNow, valuesAt, wrongIn } from './sums.js';

const project = newProject({
  data: { glasses: { kind: 'number', start: 5 }, goal: { kind: 'number', start: 8 }, week: { kind: 'list', start: [1, 2] }, books: { kind: 'records', start: [], fields: { title: { kind: 'text' }, done: { kind: 'yesno' } } } },
  places: { page: { screens: ['main', 'book'] } },
  screens: {
    main: { title: '', bar: [], parts: [{ type: 'text', name: 'text', props: {} }, { type: 'list', name: 'list', props: { items: 'books', opens: 'book' }, parts: [{ type: 'text', name: 'line', props: {} }] }] },
    book: { title: '', bar: [], parts: [{ type: 'text', name: 'about', props: {} }] },
  },
});
const names = namesAt(project, { around: 'text' });
const texts = (found) => found?.items.map((i) => i.text);

test('every function has a line about it, and an example that can be read', () => {
  expect(FUNCTION_HELP.map((f) => f.name).sort()).toEqual(Object.keys(FUNCTIONS).sort());
  for (const { call } of FUNCTION_HELP) expect(compile(call).error, call).toBe('');
});
test('the names there are', () => {
  expect(names.map((n) => n.name)).toEqual(['glasses', 'goal', 'week', 'books']);
  expect(namesAt(project, { around: 'line' }).map((n) => n.name).slice(0, 5)).toEqual(['title', 'done', 'index', 'item.title', 'item.done']);
  expect(namesAt(project, { around: 'about' }).map((n) => n.name)).toContain('given.title');
  expect(namesAt(project, { around: 'list', items: 'books' })[1]).toEqual({ name: 'done', kind: 'yesno', from: 'item' });
});
describe('what could come next', () => {
  const at = (text, mode = 'sum') => completionsAt(text.replace('|', ''), text.indexOf('|'), { mode, names });
  test('a name that was begun', () => {
    expect(texts(at('g|'))).toEqual(['glasses', 'goal']);
    expect(at('glasses - go|')).toMatchObject({ from: 10, to: 12, word: 'go' });
    expect(texts(at('goal|'))).toBe(undefined);
    expect(texts(at('zzz|'))).toBe(undefined);
    expect(texts(at("'g|"))).toBe(undefined);
  });
  test('first what fits', () => {
    expect(texts(at('|', 'list')).slice(0, 2)).toEqual(['week', 'books']);
    expect(texts(at('|')).slice(0, 2)).toEqual(['glasses', 'goal']);
    expect(texts(at('wh|', 'list'))).toEqual(['where']);
  });
  test('a sign after a value', () => {
    expect(texts(at('glasses |', 'yes')).slice(0, 2)).toEqual(['=', '!=']);
    expect(texts(at('glasses < goal a|', 'yes'))).toEqual(['and']);
    expect(at('glasses > 2|', 'yes')).toBe(null);
    expect(texts(completionsAt('glasses > 2', 11, { mode: 'yes', names, asked: true }))).toEqual(['and', 'or']);
    expect(texts(at('glasses > 2 and goal |', 'yes')).slice(4, 6)).toEqual(['=', '!=']);
  });
  test('in a text only in {…}', () => {
    expect(at('Hello g|', 'text')).toBe(null);
    expect(texts(at('Hello {g|', 'text'))).toEqual(['glasses', 'goal']);
    expect(texts(at('{glasses} of {go|} glasses', 'text'))).toEqual(['goal']);
    expect(at('{glasses} of| {goal}', 'text')).toBe(null);
    expect(holeAt('{{a', 3)).toBe(null);
  });
  test('and it is put in', () => {
    const put = (text, pick, mode) => {
      const caret = text.indexOf('|');
      const plain = text.replace('|', '');
      const found = completionsAt(plain, caret, { mode, names });
      const done = complete(plain, found, found.items.find((i) => i.text === pick), mode);
      return `${done.text.slice(0, done.caret)}|${done.text.slice(done.caret)}`;
    };
    expect(put('gl| < goal', 'glasses', 'sum')).toBe('glasses| < goal');
    expect(put('Of {gl|', 'glasses', 'text')).toBe('Of {glasses}|');
    expect(put('Of {gl|} now', 'glasses', 'text')).toBe('Of {glasses|} now');
    expect(put('ro|', 'round', 'sum')).toBe('round(|)');
    expect(put('tod|', 'today', 'sum')).toBe('today()|');
    expect(put('glasses |', '<', 'yes')).toBe('glasses < |');
    expect(insertName('Now  glasses', 4, 'goal', 'text')).toEqual({ text: 'Now {goal} glasses', caret: 10 });
    expect(insertName('glasses', 7, 'goal', 'sum')).toEqual({ text: 'glasses goal', caret: 12 });
  });
});
test('what is wrong, in plain words', () => {
  const wrong = (text, mode) => wrongIn(text, { mode, names });
  expect(wrong('')).toBe(null);
  expect(wrong('glasses < goal')).toBe(null);
  expect(wrong('glasses <')[0]).toBe("It isn't finished yet");
  expect(wrong('round(glasses')).toEqual(['At the end something is missing: {a}', { a: '“)”' }]);
  expect(wrong('cups + 1')).toEqual(['There is no data called {a}', { a: '“cups”' }]);
  expect(wrong('{glasses} of {cups}', 'text')[1]).toEqual({ a: '“cups”' });
  expect(wrong('50 } and {{ 3', 'text')).toBe(null);
  expect(wrong('item.title')).not.toBe(null);
});
test('which data could be made for a sum', () => {
  expect(missingIn('{glasses} of {cups} {spoons}', { mode: 'text', names })).toBe('cups');
  expect(missingIn('glasses < cups', { names })).toBe('cups');
  for (const text of ['glasses < goal', 'glasses <', 'item.title', 'note.title', '"cups"', 'round(glasses)']) expect(missingIn(text, { names })).toBe(undefined);
  expect(missingIn('{cups}', { mode: 'text', names: namesAt(project, { around: 'line' }) })).toBe(undefined);
});
test('what it comes to now', () => {
  const get = valuesAt(project, { around: 'text' });
  expect(valueNow('glasses / goal * 100', 'sum', get)).toBe('62.5');
  expect(valueNow('glasses < goal', 'yes', get)).toEqual({ yes: true });
  expect(valueNow('week', 'list', get)).toEqual({ count: 2 });
  expect(valueNow('{glasses} of {goal}', 'text', get)).toBe('5 of 8');
  expect(valueNow('only words', 'text', get)).toBe('');
  expect(valueNow('{title}', 'text', valuesAt(project, { around: 'line' }))).toBe('Title 1');
  expect(valueNow('{given.title}', 'text', valuesAt(project, { around: 'about' }))).toBe('Title 1');
});
test('a sum in words', () => {
  expect(inWords('glasses < goal')).toEqual(['{a} is less than {b}', { a: 'glasses', b: 'goal' }]);
  expect(inWords('not done')).toEqual(['{a} is no or empty', { a: 'done' }]);
  expect(inWords('draft')[1]).toEqual({ a: 'draft' });
  expect(inWords('count(where(books, "done", glasses < goal)) > 3')).toBe(null);
  expect(inWords('glasses < goal and done')).toBe(null);
  expect(inWords('glasses <')).toBe(null);
});
