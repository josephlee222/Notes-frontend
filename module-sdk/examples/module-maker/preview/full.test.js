// @vitest-environment jsdom
// The whole preview on a phone with the keyboard open.
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, expect, it, vi } from 'vitest';

const seen = vi.hoisted(() => ({ stage: null, under: null, height: 700 }));
vi.mock('notes-kit/react', async (original) => ({ ...(await original()), TopBar: () => null }));
vi.mock('../state/useProject.jsx', () => ({ useProject: () => ({ setView: () => {} }) }));
vi.mock('./usePreview.js', () => ({ usePreview: () => ({ places: [], settings: {}, look: { palette: { mode: 'light' } }, player: {}, lang: 'en', set: () => {} }) }));
vi.mock('./options.js', () => ({ languageItems: () => [], otherItems: () => [] }));
vi.mock('./OwnStrip.jsx', () => ({ OwnStrip: () => null }));
vi.mock('./Stage.jsx', () => ({ Stage: ({ sx }) => void (seen.stage = sx) }));
vi.mock('./Under.jsx', () => ({ Under: (props) => ((seen.under = props), createElement('input')) }));
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
const isSo = (words) => !words.includes('min-width') && seen.height <= +/max-height: (\d+)px/.exec(words)?.[1];
vi.stubGlobal('matchMedia', (words) => ({ get matches() { return isSo(words); }, addEventListener: () => {}, removeEventListener: () => {} }));
afterAll(() => vi.unstubAllGlobals());
const { default: PreviewFull } = await import('./PreviewFull.jsx');

it('a value that is changed keeps its field: the module makes room for it', async () => {
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  const draw = () => act(async () => root.render(createElement(PreviewFull)));
  const hides = () => JSON.stringify(seen.under.sx).includes('none');
  await draw();
  expect([hides(), seen.under.fill, seen.stage.height]).toEqual([true, false, undefined]);
  await act(async () => document.querySelector('input').focus());
  expect([hides(), seen.under.fill, seen.stage.height]).toEqual([false, false, undefined]); // (before the keyboard is there)
  for (const height of [500, 400]) {
    seen.height = height;
    await draw();
    expect([hides(), seen.under.fill, seen.stage.height]).toEqual([false, true, 0]);
  }
  await act(async () => root.unmount());
});
