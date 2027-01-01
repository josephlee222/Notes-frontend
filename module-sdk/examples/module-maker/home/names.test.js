import { describe, expect, it } from 'vitest';
import { newPart, newProject, putPart } from '../model/project.js';
import { freeTitle, idFor, numberedWords, ownId } from './names.js';
import { copyOf, renameProject } from './rename.js';

const water = () => ({ ...newProject({ name: 'Water tracker', version: '1.4.0' }), words: { ja: { 'Water tracker': '水分' } } });
const ID = /^[a-z][a-z0-9-]{1,30}[a-z0-9]$/;

describe('the names of modules', () => {
  it('get a number when there is one already', () => {
    expect(freeTitle('Counter', [])).toBe('Counter');
    expect(freeTitle('Counter', ['counter', 'Counter 2'])).toBe('Counter 3');
  });
  it('keep their translations with a number', () => {
    expect(numberedWords(water(), 'Water tracker 2').ja).toMatchObject({ 'Water tracker 2': '水分 2' });
    expect(numberedWords(water(), 'Water tracker too')).toEqual(water().words);
  });
  it('give ids of their own, in every writing', () => {
    expect(idFor('Water tracker')).toBe('water-tracker');
    expect(idFor('水分', () => 'ab12')).toBe('my-module-ab12');
    expect(idFor('水分 2', () => 'ab12')).toBe('my-module-ab12');
    expect(idFor('水分')).toMatch(ID);
    expect(idFor('Calendar')).toBe('my-calendar');
  });
  it('change with their translations, and with the id while nobody has it', () => {
    const p = renameProject(water(), 'Drink more');
    expect(p).toMatchObject({ name: 'Drink more', id: 'drink-more', version: '1.4.0', words: { ja: { 'Drink more': '水分' } } });
    expect(renameProject(water(), 'Drink more', { packed: true }).id).toBe('water-tracker');
    expect(renameProject({ ...water(), id: 'mine' }, 'Drink more').id).toBe('mine');
    expect(renameProject(water(), 'Water tracker')).toEqual(water());
    const said = putPart(water(), newPart(water(), 'heading', { text: 'Water tracker' }), { screen: 'main' });
    expect(Object.keys(renameProject(said, 'Drink more').words.ja)).toContain('Water tracker');
  });
  it('make a copy another module', () => {
    expect(copyOf(water(), 'Water tracker (copy)')).toMatchObject({ name: 'Water tracker (copy)', id: 'water-tracker-copy', version: '1.0.0', words: { ja: { 'Water tracker (copy)': '水分' } } });
    const other = copyOf({ ...water(), name: '水分', id: 'my-module-ab12' }, '水分のコピー');
    expect(other.id).not.toBe('my-module-ab12');
    expect(other.id).toMatch(ID);
    expect(copyOf({ ...water(), id: 'a'.repeat(32) }, '水').id).toMatch(ID);
    for (const id of ['water', 'a'.repeat(32), `${'a'.repeat(26)}-water`]) expect(ownId(id)).toMatch(ID);
    expect(ownId('water')).toMatch(/^water-[a-z0-9]{4}$/);
  });
});
