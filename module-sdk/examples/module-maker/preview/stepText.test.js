import { expect, it } from 'vitest';
import { project } from '../blocks/testing.js';
import { EVENTS } from '../model/catalogue.js';
import { eventText, outcome } from './stepText.js';

it('says what happened', () => {
  const say = (what) => eventText(project(), what);
  expect([say({ when: 'pressed', of: 'add' }), say({ when: 'pressed', of: 'title' }), say({ when: 'edited', of: 'title' }), say({ when: 'pressed', of: 'gone' })]).toEqual(['“Add a glass” was pressed', 'Enter in “A new book”', '“A new book” was changed', '“gone” was pressed']);
  expect([say({ when: 'opens' }), say({ when: 'opens', of: 'book' }), say({ when: 'changes', of: 'glasses' })]).toEqual(['The module opened', 'The screen “Book” opened', '“glasses” changed']);
  expect([say({ when: 'every', of: 1 }), say({ when: 'every', of: 300 }), say({ when: 'every' })]).toEqual(['Every 1 second', 'Every 300 seconds', 'Time went by']);
  // (Whatever there is for a part has words of its own.)
  for (const when of Object.keys(EVENTS)) expect(say({ when, of: 'add' })).toContain('“Add a glass”');
  expect([say({ name: 'addGlass' }), say({}), say({ when: 'toString' })]).toEqual(['addGlass() ran', 'Other code ran', 'Other code ran']);
});
it('says what came of a step', () => {
  const say = (kind, v, more) => outcome({ kind: 'do', value: { kind, v }, ...more });
  expect([say('number', 4), say('number', 0.1 + 0.2), say('text', 'Mia'), say('text', 'Rice\n  Eggs\n'), say('text', ''), say('text', '2027-01-02'), say('yesno', false), say('list', 3), say('thing', 'Dune'), say('thing'), say('nothing')]).toEqual(['= 4', '= 0.3', '= “Mia”', '= “Rice Eggs”', '= empty', '= Jan 2, 2027', '= No', '= 3 things', '= “Dune”', '', '= nothing']);
  const asked = (kind, v) => outcome({ kind: 'if', value: { kind, v } });
  expect([asked('yesno', true), asked('yesno', false), asked('number', 0), asked('text', 'a'), asked('list', 0), asked('thing'), asked('nothing')]).toEqual(['Yes', 'No', 'No', 'Yes', 'Yes', 'Yes', 'No']);
  expect([outcome({ kind: 'loop', turns: 12 }), outcome({ kind: 'loop' }), outcome({ kind: 'do', times: 3 }), outcome({ kind: 'do' })]).toEqual(['12×', '0×', '3×', '']);
});
