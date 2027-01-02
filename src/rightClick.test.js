// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Menu, MenuItem, Popover, ThemeProvider } from '@mui/material';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { lookOf } from './look';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
afterAll(() => vi.unstubAllGlobals());

let root, onClose;
beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  onClose = vi.fn();
});
afterEach(() => act(async () => root.unmount()));
const draw = (What, ...children) => act(async () => root.render(createElement(ThemeProvider, { theme: lookOf({ mode: 'light' }) }, createElement(What, { open: true, anchorEl: document.body, onClose }, ...children))));
/** What the browser does on a right click: whether its own menu stays away. press: false for the click that opened ours. */
const rightClick = async (on, press = true) => {
  const node = document.querySelector(on);
  const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
  await act(async () => {
    if (press) node.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
    node.dispatchEvent(e);
  });
  return [e.defaultPrevented ? 'ours' : 'the browser’s', onClose.mock.calls.length];
};

it('closes a menu, and keeps the browser’s away', async () => {
  await draw(Menu, createElement(MenuItem, { key: 1 }, 'Pin label'), createElement('input', { key: 2 }), createElement(MenuItem, { key: 3, component: 'a', href: '/a.pdf' }, 'Download'));
  expect(await rightClick('.MuiBackdrop-root', false)).toEqual(['ours', 0]);
  expect(await rightClick('[role="menuitem"]')).toEqual(['ours', 0]);
  expect(await rightClick('input')).toEqual(['the browser’s', 0]);
  expect(await rightClick('a')).toEqual(['the browser’s', 0]);
  expect(await rightClick('.MuiBackdrop-root')).toEqual(['ours', 1]);
});

it('takes nothing from the finger that held a label until its menu came', async () => {
  const onClick = vi.fn();
  const click = (on, detail = 1) => act(async () => document.querySelector(on).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })));
  const press = (on) => act(async () => document.querySelector(on).dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })));
  const menu = (key) => draw(Menu, createElement(MenuItem, { key, onClick }, 'Pin label'));
  await menu(1);
  await click('.MuiBackdrop-root');
  expect(onClose).not.toHaveBeenCalled();
  await press('.MuiBackdrop-root');
  await click('.MuiBackdrop-root');
  expect(onClose).toHaveBeenCalledOnce();

  await act(async () => root.render(null));
  await menu(2);
  await click('[role="menuitem"]'); // the menu came up under the finger
  expect(onClick).not.toHaveBeenCalled();
  await press('[role="menuitem"]');
  await click('[role="menuitem"]');
  expect(onClick).toHaveBeenCalledOnce();

  await act(async () => root.render(null));
  await menu(3);
  await click('[role="menuitem"]', 0); // Enter
  expect(onClick).toHaveBeenCalledTimes(2);
});

it('leaves the browser’s where there is text to copy', async () => {
  await draw(Popover, createElement('p', { key: 1 }, 'Variable not found'), createElement('button', { key: 2 }, 'Work'));
  expect(await rightClick('p')).toEqual(['the browser’s', 0]);
  expect(await rightClick('button')).toEqual(['ours', 0]);
  expect(await rightClick('.MuiBackdrop-root')).toEqual(['ours', 1]);
});
