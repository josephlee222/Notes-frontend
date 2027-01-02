// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import LabelsSection from './LabelsSection';

vi.mock('../hooks', () => ({ useNotes: () => [{ id: '1', tags: ['Work'] }] }));
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
afterAll(() => vi.unstubAllGlobals());

let root, onGo;
beforeEach(async () => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  onGo = vi.fn();
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(LabelsSection, { onGo, onEdit: () => {} }))));
});
afterEach(() => act(async () => root.unmount()));
const press = (type, button = 0, detail = 1) => act(async () => document.querySelector('[title="Work"]').dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, button, detail }), { pointerType: 'mouse' })));

it('opens a label with the first click after its menu', async () => {
  await press('pointerdown', 2);
  await press('contextmenu', 2);
  expect(document.querySelector('[role="menu"]')).toBeTruthy();
  await press('pointerdown');
  await press('click');
  expect(onGo).toHaveBeenCalledWith('/?tag=Work');
});

it('and with the first Enter', async () => {
  await press('contextmenu', 2);
  await press('click', 0, 0); // (MUI makes this out of Enter)
  expect(onGo).toHaveBeenCalledWith('/?tag=Work');
});
