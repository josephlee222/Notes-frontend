// The one frame of the bigger windows: a page with a bar on phones, a dialog with its buttons below elsewhere.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, test, vi } from 'vitest';
import FullScreenDialog from './FullScreenDialog';

const { screen } = vi.hoisted(() => ({ screen: {} }));
vi.mock('./usePhone', () => ({ usePhone: () => screen.phone }));
beforeEach(() => (screen.phone = true));

const draw = (props) => renderToStaticMarkup(createElement(FullScreenDialog, { open: true, disablePortal: true, title: 'Labels', onClose: () => {}, ...props }, 'What is in it'));
const buttons = (html) => [...html.matchAll(/<button.*?<\/button>/gs)].map(([b]) => b.match(/aria-label="(.*?)"/)?.[1] || b.replace(/<style.*?<\/style>|<[^>]*>/gs, ''));
const named = (html) => {
  const id = html.match(/role="dialog"[^>]*aria-labelledby="([^"]*)"|aria-labelledby="([^"]*)"[^>]*role="dialog"/);
  const at = html.indexOf(`id="${id[1] || id[2]}"`);
  return html.slice(at).replace(/<style.*?<\/style>/gs, '').replace(/^[^>]*>/, '').split('</h2>')[0].replace(/<[^>]*>/g, '');
};
const action = { label: 'Save labels', short: 'Save' };

test('on a phone: one way out at the left, the main action at the right, nothing below', () => {
  const html = draw({ action, closeText: 'Cancel' });
  expect(buttons(html)).toEqual(['Close', 'Save']);
  expect(named(html)).toBe('Labels');
  expect(html.indexOf('Save')).toBeLessThan(html.indexOf('What is in it'));
});

test('on a phone, a window that belongs to another one has an arrow', () => {
  expect(buttons(draw({ back: () => {}, closeText: 'Close' }))).toEqual(['Back']);
});

test('on a wide screen: its buttons below, with their whole names', () => {
  screen.phone = false;
  const html = draw({ action, closeText: 'Cancel', others: createElement('button', null, 'Browse') });
  expect(buttons(html)).toEqual(['Browse', 'Cancel', 'Save labels']);
  expect(named(html)).toBe('Labels');
  expect(html.indexOf('Save labels')).toBeGreaterThan(html.indexOf('What is in it'));
  expect(buttons(draw())).toEqual(['Close']); // nothing to do in it: an X at the top
});

test('buttons beside the title are no part of its name', () => {
  for (const phone of [true, false]) {
    screen.phone = phone;
    const html = draw({ tools: createElement('button', null, 'Reset'), closeText: 'Close' });
    const id = html.match(/aria-labelledby="([^"]*)"/)[1];
    expect([...html.matchAll(/<(\w+)[^>]* id="([^"]*)"/g)].filter((m) => m[2] === id).map((m) => m[1])).toEqual(['h2']);
  }
});
