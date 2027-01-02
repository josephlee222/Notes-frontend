// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULTS, getAppearance, setAppearance } from '../appearance';
import { colorsOf } from '../palette';
import { buildTheme } from '../theme';

const server = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../api', async (real) => ({ ...(await real()), api: server.api }));
const { default: TryModule } = await import('./TryModule');

const info = (...types) => ({ id: 'water', name: 'Water', version: '1.0.0', base: 'http://ext/_try/a/', permissions: [], granted: [], optional: [], network: [], slots: types.map((type) => ({ type, title: `A ${type}`, entry: 'index.html' })) });
const screen = (...queries) => vi.stubGlobal('matchMedia', (query) => ({ matches: queries.includes(query), addEventListener() {}, removeEventListener() {} }));
let root;
const open = (its, children) => {
  server.api.mockResolvedValue({ info: its });
  const window = createElement(TryModule, { open: true, onClose: () => {}, ask: 'a', name: 'Water', version: '1.0.0' }, children);
  return act(async () => root.render(createElement(MemoryRouter, null, createElement(ThemeProvider, { theme: buildTheme('light', false, getAppearance()) }, window))));
};
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it('shows a panel over the window where there is no room beside the note', async () => {
  screen('(min-width:600px)');
  await open(info('panel'));
  await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'A panel').click());
  const [window, panel] = document.querySelectorAll('.MuiModal-root');
  expect(panel.querySelector('iframe')).toBeTruthy();
  expect(+getComputedStyle(panel).zIndex).toBeGreaterThanOrEqual(+getComputedStyle(window).zIndex);
});

it('has its buttons in the bar of a phone that is held sideways, where a foot would take the room', async () => {
  const inBar = () => !!document.getElementById('install').closest('.MuiAppBar-root');
  const install = createElement('button', { id: 'install' }, 'Install');
  screen('(min-width:600px)');
  await open(info('page'), install);
  expect(inBar()).toBe(false);
  await act(async () => root.render(null));
  screen('(min-width:600px)', '(max-height: 480px) and (orientation: landscape)');
  await open(info('page'), install);
  expect(inBar()).toBe(true);
});

it('keeps the look that was chosen when it shows the other of light and dark', async () => {
  const look = { accent: 'blue', tinted: true };
  setAppearance(look);
  screen('(min-width:600px)');
  await open(info('page'));
  const bar = () => getComputedStyle([...document.querySelectorAll('.MuiAppBar-root')].at(-1)).backgroundColor;
  const rgb = (hex) => `rgb(${hex.match(/\w\w/g).map((v) => parseInt(v, 16)).join(', ')})`;
  expect(bar()).toBe(rgb(colorsOf({ mode: 'light', ...look }).surface));
  await act(async () => document.querySelector('[aria-label="Dark"]').click());
  expect(bar()).toBe(rgb(colorsOf({ mode: 'dark', ...look }).surface));
  setAppearance(DEFAULTS);
});
