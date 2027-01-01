// @vitest-environment jsdom
// What opens over the page, on a computer.
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, expect, it, vi } from 'vitest';
import { Sheet } from './controls.jsx';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
afterAll(() => vi.unstubAllGlobals());

it('stays as wide as it is when something comes beside it', async () => {
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  const draw = async (side) => {
    await act(async () => root.render(createElement(Sheet, { open: true, tall: true, width: 620, side }, 'Hello')));
    const { flexGrow, flexShrink, width } = getComputedStyle(document.querySelector('.MuiDialog-paper').firstElementChild);
    return { flexGrow, flexShrink, width };
  };
  const alone = await draw(null);
  expect(alone).toEqual({ flexGrow: '0', flexShrink: '0', width: '620px' });
  expect(await draw('It runs')).toEqual(alone);
  await act(async () => root.unmount());
});
