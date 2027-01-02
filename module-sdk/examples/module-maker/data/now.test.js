import { expect, it } from 'vitest';
import { cellText, fieldsOfThings, nowText } from './now.js';

it('says what data is at this moment', () => {
  const say = (kind, value, more) => nowText({ kind }, value, more);
  expect([say('number', 1234.5), say('number', 0.1 + 0.2), say('text', 'Mia'), say('text', ''), say('yesno', false), say('date', '2027-01-02'), say('date', '')]).toEqual(['1,234.5', '0.3', '“Mia”', 'empty', 'No', 'Jan 2, 2027', 'No date']);
  expect(say('list', [6, 8, 7])).toBe('6, 8, 7');
  expect(say('list', ['2026-12-30', 'later'])).toBe('Dec 30, 2026, later');
  expect(say('list', [1, 2, 3, 4, 5, 6, 7])).toBe('7 numbers: 1, 2, 3, 4, 5, 6…');
  expect(say('list', ['a', 'b'], 340)).toBe('340 texts: a, b…');
  expect(say('list', [])).toBe('empty');
  expect(say('records', [{ id: 'x1', title: 'Dune' }, { id: 'x2', title: '', pages: 3 }])).toBe('2 records: Dune');
  expect(say('records', [{ id: 'x1', title: '', done: false }])).toBe('1 record');
});
it('hides nothing that is not of its kind', () => {
  expect([nowText({ kind: 'number' }, '5'), nowText({ kind: 'number' }, undefined), nowText({ kind: 'text' }, 7), nowText({ kind: 'records' }, ['a'])]).toEqual(["'5'", 'undefined', '7', "['a']"]);
  expect(nowText({ kind: 'date' }, 'soon')).toBe("'soon'");
});
it('has the things of a list for a table', () => {
  const things = [{ id: 'a', title: 'Dune', done: true, pages: '3' }];
  const fields = fieldsOfThings({ fields: { title: { kind: 'text' }, done: { kind: 'yesno' }, pages: { kind: 'number' }, note: { kind: 'text' } } }, things);
  expect(fields.map((f) => cellText(things[0], f))).toEqual(['Dune', 'Yes', "'3'", '']);
  expect(fieldsOfThings({}, things)).toEqual([{ name: 'title', kind: 'text' }, { name: 'done', kind: 'yesno' }, { name: 'pages', kind: 'text' }]);
});
