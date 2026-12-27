import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { msg } from '../i18n';
import ColorDots from './ColorDots';

const colors = [{ id: null, name: msg('None', 'colour') }, { id: 'red', name: msg('Red'), css: '#f00' }, { id: 'blue', name: msg('Blue'), css: '#00f' }];
const dots = (value) =>
  [...renderToStaticMarkup(createElement(ColorDots, { label: 'Colour', colors, value, onPick: () => {} })).matchAll(/<button[^>]*role="radio"[^>]*>/g)].map(([b]) => ['aria-label', 'aria-checked', 'tabindex'].map((a) => b.match(new RegExp(`${a}="(.*?)"`))[1]).join(' '));

test('colours are radio buttons with names, and one stop for Tab: the one that is on, or the first', () => {
  expect(dots('red')).toEqual(['None false -1', 'Red true 0', 'Blue false -1']);
  expect(dots(null)).toEqual(['None true 0', 'Red false -1', 'Blue false -1']);
  expect(dots('gone')).toEqual(['None false 0', 'Red false -1', 'Blue false -1']);
});
