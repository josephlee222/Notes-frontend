import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { FONTS } from '../../fonts/list';
import { colorsOf } from '../../palette';
import Segmented from '../Segmented';
import AccentColors from './AccentColors';
import CustomColor from './CustomColor';
import { FONT_KINDS } from './fontWords';

vi.mock('../../labels', () => ({ COLOR_NAMES: { amber: 'Amber', orange: 'Orange', red: 'Red', pink: 'Pink', purple: 'Purple', blue: 'Blue', teal: 'Teal', green: 'Green', grey: 'Grey' } })); // (it brings the whole store of notes)

const draw = (el) => renderToStaticMarkup(el).replace(/<style.*?<\/style>/g, '');
const attrs = (tag, ...names) => names.map((n) => tag.match(new RegExp(`${n}="(.*?)"`))?.[1]).join(' ');

test('accent colours are radio buttons with names, and one stop for Tab', () => {
  const swatches = (value) => [...draw(createElement(AccentColors, { label: 'Accent colour', value, colors: colorsOf({ mode: 'light', accent: '#11858a' }), onPick() {} })).matchAll(/<button[^>]*role="radio"[^>]*>/g)].map(([b]) => attrs(b, 'aria-label', 'aria-checked', 'tabindex'));
  expect(swatches('blue')).toEqual(['Amber', 'Orange', 'Red', 'Pink', 'Purple', 'Blue', 'Teal', 'Green', 'Grey', 'Custom colour'].map((name) => `${name} ${name === 'Blue'} ${name === 'Blue' ? 0 : -1}`));
  expect(swatches('custom').at(-1)).toBe('Custom colour true 0');
});

test('the sliders of a custom colour say what they are in words, and the field has its code', () => {
  const html = draw(createElement(CustomColor, { hex: '#2b6be4', onChange() {} }));
  const [hue, saturation] = [...html.matchAll(/<input[^>]*type="range"[^>]*>/g)].map(([i]) => attrs(i, 'aria-valuetext', 'value'));
  expect(hue).toBe('Blue, 262° 262');
  expect(saturation).toMatch(/^\d+% \d+$/);
  expect(html).toContain('value="#2B6BE4"');
  expect(html).toContain('aria-invalid="false"');
});

test('a segmented control says which one is chosen', () => {
  const html = draw(createElement(Segmented, { label: 'Theme', options: [{ id: 'a', label: 'One' }, { id: 'b', label: 'Two' }], value: 'b', onChange() {} }));
  expect(html).toContain('aria-label="Theme"');
  expect([...html.matchAll(/<button[^>]*>/g)].map(([b]) => attrs(b, 'value', 'aria-pressed'))).toEqual(['a false', 'b true']);
});

test('every font has a hint', () => {
  expect(Object.keys(FONT_KINDS)).toEqual(Object.keys(FONTS));
});
