import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { ScopeSwitches, SwitchRow } from './SwitchRow';

// (Without the styles, which are written into the markup too.)
const draw = (el) => renderToStaticMarkup(el).replace(/<style.*?<\/style>/g, '');
const html = (props) => draw(createElement(SwitchRow, { title: 'Dark photos', hint: 'Only on this device', onChange() {}, ...props }));
const count = (text, part) => text.split(part).length - 1;

test('a row is one control: a switch that says whether it is on, with its hint as the description', () => {
  const on = html({ checked: true });
  const [, row] = on.match(/^<div([^>]*)>/);
  expect(row).toContain('role="switch"');
  expect(row).toContain('aria-checked="true"');
  expect(row).toContain('tabindex="0"');
  const id = (name) => row.match(new RegExp(`${name}="([^"]+)"`))[1];
  expect(on).toContain(`id="${id('aria-labelledby')}">Dark photos<`);
  expect(on).toContain(`id="${id('aria-describedby')}">Only on this device<`);
  expect(html({ checked: false })).toContain('aria-checked="false"');
});

test('what looks like a switch at its end is a picture: no second control', () => {
  const on = html({ checked: true });
  expect(on).toMatch(/<span inert="" class="MuiSwitch-root/);
  expect(count(on, 'tabindex="0"')).toBe(1);
  expect(count(on, 'aria-label=')).toBe(0);
});

test('a switch that is off for now can not be reached or pressed', () => {
  const off = html({ checked: false, disabled: true });
  expect(off).toContain('aria-disabled="true"');
  expect(count(off, 'tabindex="0"')).toBe(0);
});

test('what always comes with an app is a line of text, not a control', () => {
  const both = draw(createElement(ScopeSwitches, { scopes: ['notes:read', 'notes:write'], chosen: { 'notes:read': true }, onChange() {} }));
  expect(count(both, 'role="switch" aria-checked')).toBe(1);
  expect(both).toContain('Always included');
});
