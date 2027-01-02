// Words of others stand for things that are there, and only for those that have no such name here.
import { describe, expect, it } from 'vitest';
import { CATALOGUE, propsOf } from '../model/catalogue.js';
import { choiceNamed, CHOICES, dataKind, ICONS, keepNamed, PARTS, partNamed, placeNamed, plain, PROPS, propNamed } from './aliases.js';
import { ICONS as OURS } from './testing.js';

describe('other names', () => {
  it('lead to something', () => {
    const types = CATALOGUE.map(({ type }) => type);
    const keys = new Set(types.flatMap((type) => propsOf(type).map(({ key }) => key)));
    const values = new Set(CATALOGUE.flatMap(({ props }) => props.flatMap(({ options = [] }) => options.map(({ value }) => value))));
    const icons = new Set(OURS.map(({ name }) => name));
    expect([...PARTS.values()].filter((type) => !types.includes(type))).toEqual([]);
    expect(Object.keys(PROPS).filter((key) => !keys.has(key))).toEqual([]);
    expect(Object.keys(CHOICES).filter((value) => !values.has(value))).toEqual([]);
    expect(Object.values(ICONS).filter((name) => !icons.has(name))).toEqual([]);
    // (One that is there already needs no other.)
    expect([...PARTS.keys()].filter((name) => types.some((type) => plain(type) === name))).toEqual([]);
    expect(Object.keys(ICONS).filter((name) => icons.has(name))).toEqual([]);
  });
  it('are found however they are written', () => {
    expect(['textField', 'Text Field', 'text-field', 'INPUT', 'Calendar', 'Month calendar', 'Free area', 'pie chart', 'piechart', 'nothing'].map((name) => partNamed(name)?.type)).toEqual(['textField', 'textField', 'textField', 'textField', 'calendar', 'calendar', 'area', 'chart', 'chart', undefined]);
    expect(['Number', 'int', 'boolean', 'records', 'objects', 'x'].map(dataKind)).toEqual(['number', 'number', 'yesno', 'records', 'records', undefined]);
    expect(['open', 'session', 'note', 'x'].map(keepNamed)).toEqual(['open', 'open', 'block', undefined]);
    expect(['page', 'note_action', 'codeblock', 'sidebar', 'x'].map(placeNamed)).toEqual(['page', 'action', 'block', 'panel', undefined]);
  });
  it('are only taken where a part has the one and not the other', () => {
    const named = (type, name, ...set) => propNamed(name, propsOf(type), (key) => set.includes(key))?.key;
    expect([named('button', 'label'), named('button', 'label', 'text'), named('button', 'LOOK'), named('progress', 'max'), named('picture', 'src')]).toEqual(['text', undefined, 'look', 'most', 'from']);
    const look = propsOf('button').find(({ key }) => key === 'look').options;
    expect(['tonal', 'Soft', 'primary', 'ghost', 'x', null].map((value) => choiceNamed(value, look))).toEqual(['tonal', 'tonal', 'filled', 'text', undefined, undefined]);
  });
});
