import { describe, expect, it } from 'vitest';
import { laidOver } from './laid.js';

const head = (name, ...screens) => ({ 'module.json': JSON.stringify({ name, places: { page: screens } }) });
const all = (files, gone = [], cut = null) => ({ files, gone, cut });
const WATER = { ...head('Water', 'main', 'day'), 'main.json': '{}', 'main.js': 'a();', 'day.json': '{}', 'day.js': 'c();', 'shared.js': 'd();' };
const had = all(WATER);

describe('An answer after another one', () => {
  it('only has what changes', () => {
    const next = all({ 'main.js': 'b();' }, ['old.json'], 'main.js');
    expect(laidOver({ had: null }, next)).toEqual(next);
    expect(laidOver({ had }, null)).toBe(had);
    const before = all({ ...WATER, 'old.json': '{}' }, ['main.js', 'far.json']);
    for (const more of [true, false]) expect(laidOver({ had: before, more }, next)).toEqual(all({ ...WATER, 'main.js': 'b();' }, ['far.json', 'old.json'], 'main.js'));
  });
  it('is not another module when only its name was put right', () => {
    for (const files of [head('Tea', 'main', 'day'), { 'module.json': '{ "name": "Tea" }' }, { ...head('Tea', 'main', 'day'), 'main.json': '{}' }]) {
      for (const more of [true, false]) expect(laidOver({ had, more }, all(files))).toEqual(all({ ...WATER, ...files }));
    }
    // (Code that is as it was is often left out.)
    expect(laidOver({ had }, all({ ...head('Water', 'main', 'day'), 'main.json': '{}', 'day.json': '{}' })).files['main.js']).toBe('a();');
  });
  it('takes the place of all others when it is another module, unless it was asked for to go with them', () => {
    const tea = all({ ...head('Tea', 'main', 'pot'), 'main.json': '{}', 'pot.json': '{}' });
    expect(laidOver({ had }, tea)).toEqual(tea);
    const cut = all({ ...head('Tea', 'main', 'pot'), 'main.json': '{' }, [], 'main.json');
    expect(laidOver({ had }, cut)).toEqual(cut);
    expect(laidOver({ had, more: true }, tea).files['shared.js']).toBe('d();');
    expect(laidOver({ had, sent: {} }, tea).files['shared.js']).toBe('d();');
    expect(laidOver({ had: all({ 'style.css': 'b {}' }) }, tea)).toEqual(tea);
  });
  it('takes the screens away that it no longer names', () => {
    const next = all({ ...head('Water', 'main', 'today'), 'today.json': '{}' });
    expect(Object.keys(laidOver({ had, more: true }, next).files)).toEqual(['module.json', 'main.json', 'main.js', 'shared.js', 'today.json']);
    // (That no place named it wasn't wrong before, and isn't now.)
    expect(laidOver({ had: all({ ...WATER, 'more.json': '{}' }), more: true }, next).files['more.json']).toBe('{}');
    expect(Object.keys(laidOver({ had, more: true }, all({ 'module.json': '{ "name": "Water" }' })).files)).toEqual(Object.keys(WATER));
  });
  it('keeps the screens that it may still name, when it was cut off there', () => {
    const cut = all({ 'module.json': '{ "name": "Water", "places": { "page": ["main", "da' }, [], 'module.json');
    for (const more of [true, false]) {
      const now = laidOver({ had, more }, cut);
      expect(Object.keys(now.files)).toEqual(Object.keys(WATER));
      expect(laidOver({ had: now, more: true }, all(head('Water', 'main', 'day')))).toEqual(all(WATER));
    }
  });
});
