// @vitest-environment jsdom
// The app's windows that a module can open: what a press in them does, and when.
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({ api: vi.fn(), call: vi.fn(), consent: vi.fn(), toast: vi.fn() }));
vi.mock('../api', () => ({ api: server.api, Api: { moduleCall: server.call } }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { username: 'mina' }, updateUser: () => {} }) }));
vi.mock('./custom/server', async () => ({ ServerContext: (await import('react')).createContext({ consent: server.consent }) }));
vi.mock('../components/shell', () => ({ useShell: () => ({ toast: server.toast }) }));
const { default: GalleryShare } = await import('./GalleryShare');
const { default: PermissionQuestion } = await import('./PermissionQuestion');
const { default: ReportTemplate } = await import('../components/ReportTemplate');
const { itemToShare } = await import('./custom/gallery');

let root;
const show = (what, props) => act(async () => root.render(createElement(what, { open: true, onClose: () => {}, ...props })));
const text = () => document.querySelector('[role=dialog]').textContent;
const button = (name) => [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent === name);
const press = (el) => act(async () => el.click());
const pass = (ms) => act(async () => void vi.advanceTimersByTime(ms));
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.clearAllMocks();
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.useRealTimers();
});

it('is allowed by nobody who was still pressing what the module had there', async () => {
  const onClose = vi.fn();
  await show(PermissionQuestion, { id: 'kanban', info: { name: 'Kanban' }, names: ['labels.read'], onClose });
  await press(button('Allow'));
  await pass(300);
  await press(button('Not now'));
  expect([server.consent.mock.calls, onClose.mock.calls]).toEqual([[], []]);
  await pass(400);
  await press(button('Allow'));
  expect([server.consent.mock.calls, onClose.mock.calls]).toEqual([[['kanban', true, { optional: ['labels.read'] }]], [[true]]]);
});

it('shows all texts that are shared, and shares what was written', async () => {
  const item = itemToShare({ kind: 'deck', title: 'Words', title_localized: { en: 'Words of Mina', ja: 'ことば' }, description_localized: { 'zh-Hant': '給米娜' }, languages: ['en', 'ja'], content: 1 });
  server.api.mockResolvedValue({ result: { shared: { id: 'a', revision: 1 } } });
  const onClose = vi.fn();
  await show(GalleryShare, { from: 'cards', module: 'Cards', item, onClose });
  expect(text()).toMatch(/日本語ことば.*繁體中文給米娜/);
  expect(text()).not.toContain('Mina');
  await pass(700);
  await press(button('Share'));
  expect(server.api.mock.calls[0][1].body).toMatchObject({ title: 'Words', title_localized: { ja: 'ことば' }, description_localized: { 'zh-Hant': '給米娜' } });
  expect(onClose).toHaveBeenCalledWith({ id: 'a', revision: 1 });
});

it('says when others won’t see it, as an admin hid what it takes the place of', async () => {
  const item = itemToShare({ id: 'a', kind: 'deck', title: 'Words', content: 1 });
  for (const hidden of [true, undefined]) {
    server.call.mockResolvedValue({ result: { items: [{ id: 'b', hidden: true }, { id: 'a', hidden }], total: 2 } });
    await show(GalleryShare, { key: String(hidden), from: 'cards', module: 'Cards', item });
    expect([text().includes("Others can't see it."), text().includes('Everyone with Cards can see and copy it.')]).toEqual([!!hidden, !hidden]);
  }
  expect(server.call.mock.calls[0]).toEqual(['cards', 'gallery.list', { mine: true, limit: 60 }]);
});

it('says so afterwards when only the server knew that', async () => {
  for (const [hidden, said] of [[true, "An admin hid this. Others can't see it."], [undefined, 'Shared']]) {
    server.api.mockResolvedValue({ result: { shared: { id: 'a', revision: 2, hidden } } });
    await show(GalleryShare, { key: said, from: 'cards', module: 'Cards', item: itemToShare({ key: 'k', kind: 'deck', title: 'Words', content: 1 }) });
    await pass(700);
    await press(button('Share'));
    expect(server.toast).toHaveBeenLastCalledWith(said);
  }
});

it('can’t be taken back while it is on its way', async () => {
  let arrive;
  const onClose = vi.fn();
  await show(ReportTemplate, { title: 'Report “Words”', send: () => new Promise((done) => (arrive = done)), onClose });
  await press(document.querySelector('[role=dialog] input[type=radio]'));
  await press(button('Send report'));
  await press(button('Cancel'));
  await act(async () => document.querySelector('[role=dialog]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => arrive());
  expect(onClose.mock.calls).toEqual([[true]]);
});
