// @vitest-environment jsdom
// Dialogs that work with the open project: where the keys are once one of them is gone.
import { act, createElement, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, expect, it, vi } from 'vitest';
import { storage } from './testing.js';

vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage }));
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} })); // (a computer)
afterAll(() => vi.unstubAllGlobals());
const { newProject } = await import('../model/project.js');
const { ProjectProvider, useProject } = await import('./useProject.jsx');
const { Sheet } = await import('../ui/controls.jsx');

let show;
function Inside() {
  const open = useProject();
  useEffect(() => void (show = open.show));
  return [createElement('button', { key: 'button' }), createElement('div', { key: 'page', 'data-canvas': '', tabIndex: -1 })];
}
const Dialog = ({ open, close }) => createElement(Sheet, { open, onClose: () => close(), title: 'Hello' });
const soon = (ms) => act(() => new Promise((done) => setTimeout(done, ms)));
let root;
afterEach(() => act(async () => root.unmount()));

it('goes on where a dialog was opened, and in the page when nothing on it did that', async () => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(createElement(ProjectProvider, { value: { key: 'a', project: newProject(), isKept: true } }, createElement(Inside))));
  for (const from of ['button', null]) {
    if (from) document.querySelector(from).focus();
    else document.activeElement.blur();
    await act(async () => void show(Dialog));
    expect(document.activeElement.closest('[role=dialog]')).toBeTruthy();
    await act(async () => document.querySelector('[role=dialog] [aria-label=Close]').click());
    await soon(600); // (it is gone at the end of this)
    await soon(300);
    expect(document.activeElement).toBe(document.querySelector(from || '[data-canvas]'));
  }
});
