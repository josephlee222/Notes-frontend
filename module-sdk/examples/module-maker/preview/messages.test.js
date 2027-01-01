// @vitest-environment jsdom
// The box under the preview before anything was said.
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { newProject, setLogic } from '../model/project.js';
import { Messages } from './Messages.jsx';
import { makePreview } from './store.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

async function says(project) {
  const store = makePreview();
  const box = document.createElement('div');
  const root = createRoot(box);
  await act(async () => root.render(createElement(Messages, { of: { store, project, settings: store.state } })));
  const text = box.textContent;
  await act(async () => root.unmount());
  return text;
}

it('speaks of console.log() only to who writes code', async () => {
  const project = newProject();
  expect(await says(project)).toBe('Mistakes show here.');
  expect(await says(setLogic(project, 'main', { use: 'code', text: 'let n = 1;' }))).toContain('console.log()');
});
