// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@mui/material';
import { afterAll, expect, it, vi } from 'vitest';
import { OpenMenu } from './menu.jsx';
import { themeOf } from './theme.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
afterAll(() => vi.unstubAllGlobals());

it('never lets the menu of the browser come over it', async () => {
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  const close = vi.fn();
  await act(async () => root.render(createElement(ThemeProvider, { theme: themeOf({ mode: 'light' }) }, createElement(OpenMenu, { anchor: document.body, items: [{ label: 'Duplicate' }], open: true, close }))));
  const beside = document.querySelector('.MuiBackdrop-root');
  const row = document.querySelector('[role="menuitem"]');
  const send = async (node, type) => {
    const e = new MouseEvent(type, { bubbles: true, cancelable: true, button: 2 });
    await act(async () => void node.dispatchEvent(e));
    return e.defaultPrevented;
  };
  // On Windows the browser asks for its menu as the button comes up, and that is in here when the menu opened as it went down.
  expect([await send(beside, 'contextmenu'), close.mock.calls.length]).toEqual([true, 0]);
  // On the menu itself, nothing happens.
  await send(row, 'pointerdown');
  expect([await send(row, 'contextmenu'), close.mock.calls.length]).toEqual([true, 0]);
  // Another right click beside it closes it.
  await send(beside, 'pointerdown');
  expect([await send(beside, 'contextmenu'), close.mock.calls.length]).toEqual([true, 1]);
  await act(async () => root.unmount());
});
