// @vitest-environment jsdom
// What opens over the page: beside each other on a computer, from below on a phone.
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Sheet } from './controls.jsx';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
let isWide = true;
vi.stubGlobal('matchMedia', () => ({ matches: isWide, addEventListener: () => {}, removeEventListener: () => {} }));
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

describe('pulled down by its handle', () => {
  const PULLED = 'translate(0px, 100px)';
  let paper, root, measured;
  const hand = (type, clientY) => act(async () => void paper.firstElementChild.dispatchEvent(new MouseEvent(type, { bubbles: true, clientY })));
  const draw = (open, onClose) => act(async () => root.render(createElement(Sheet, { open, onClose }, 'Hello')));
  beforeEach(async () => {
    isWide = false;
    Element.prototype.setPointerCapture = () => {};
    root = createRoot(document.body.appendChild(document.createElement('div')));
    measured = [];
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function measure() {
      if (this === paper) measured.push(this.style.transform);
      return new DOMRect(0, 300, 400, 500);
    });
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    vi.restoreAllMocks();
    delete Element.prototype.setPointerCapture;
    isWide = true;
  });
  const pull = async (to) => {
    paper = document.querySelector('.MuiDrawer-paper');
    await hand('pointerdown', 10);
    await hand('pointermove', 10 + to);
    measured.length = 0;
    await hand('pointerup', 10 + to);
  };

  it('closes from where it was let go', async () => {
    const onClose = vi.fn(() => root.render(createElement(Sheet, { open: false, onClose }, 'Hello')));
    await draw(true, onClose);
    await pull(100);
    expect(onClose).toHaveBeenCalledOnce();
    // (Measured at any other place, and were it for no longer than that, it would be drawn there first: open again, and then closing.)
    expect(measured.length).toBeGreaterThan(0);
    expect(new Set(measured)).toEqual(new Set([PULLED]));
  });
  it('goes back after a short way, or when it stays open', async () => {
    const onClose = vi.fn(); // (as one does that asks first)
    await draw(true, onClose);
    await pull(40);
    expect([onClose.mock.calls.length, paper.style.transform]).toEqual([0, 'none']);
    await pull(100);
    await act(() => new Promise((done) => requestAnimationFrame(done)));
    expect([onClose.mock.calls.length, paper.style.transform]).toEqual([1, 'none']);
  });
});
