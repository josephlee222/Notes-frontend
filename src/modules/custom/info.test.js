// The names a custom module shows, in the app's language (name_localized and so on in its module.json).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectModule } from './bridge';
import { codeRenderers, customEntry, customModules, customNav, madeBy, noteMenuItems, pageSlot, translated } from './info';

vi.mock('../../session', () => ({ onSignOut: () => {} }));
const app = vi.hoisted(() => ({ language: 'ja' }));
vi.mock('../../i18n', async (real) => {
  const { tagFor } = await vi.importActual('../../i18n/languages');
  const words = { '{name} block': { ja: '{name}ブロック' }, '{text} ({more})': { ja: '{text}（{more}）' } };
  const t = (text, vars = {}) => (words[text]?.[app.language] || text).replace(/\{(\w+)\}/g, (_, k) => vars[k]);
  return {
    ...(await real()),
    t,
    aside: (text, more) => t('{text} ({more})', { text, more }),
    language: () => app.language,
    localized: (from, key, other = from[key]) => from[`${key}_localized`]?.[tagFor(Object.keys(from[`${key}_localized`]), app.language)] || other,
  };
});
afterEach(() => void (app.language = 'ja'));

const kanban = () => ({
  id: 'kanban',
  enabled: true,
  custom: {
    name: 'Kanban',
    name_localized: { ja: 'カンバン', 'zh-TW': '看板' },
    summary: 'Boards of your notes',
    summary_localized: { ja: 'ノートのボード' },
    version: '2.1.1',
    base: 'https://ext/kanban/2.1.1/',
    slots: [
      { type: 'page', entry: 'index.html', title: 'Kanban' },
      { type: 'codeblock', entry: 'block.html', language: 'kanban', title: 'Kanban board', title_localized: { ja: 'カンバンボード' }, template: 'To do', template_localized: { ja: '未着手' } },
      { type: 'codeblock', entry: 'block.html', language: 'lanes', title: 'Kanban block' },
      { type: 'panel', entry: 'panel.html', title: 'Board', title_localized: { ja: 'ボード', 'zh-Hant': '看板' } },
      { type: 'note_action', entry: 'action.html', title: 'Add to board' },
    ],
  },
});
const shows = (user) => [
  customNav(user, null)[0].label,
  ...Object.values(codeRenderers(user)).map((r) => `${r.slot.title}: ${r.slot.template ?? ''}`),
  ...noteMenuItems(user).map((i) => i.label),
  customEntry(user, 'kanban').custom.summary,
];

describe('the texts of a custom module', () => {
  it('are in the app\'s language in every menu', () => {
    const user = { modules: [{ id: 'tasks', enabled: true }, kanban()] };
    // (The page is called like the module, and so is the block that got its title from the server.)
    expect(shows(user)).toEqual(['カンバン', 'カンバンボード: 未着手', 'カンバンブロック: ', 'ボード', 'Add to board', 'ノートのボード']);
    app.language = 'zh-Hant'; // finds zh-TW
    expect(shows(user)).toEqual(['看板', 'Kanban board: To do', '看板 block: ', '看板', 'Add to board', 'Boards of your notes']);
    app.language = 'en';
    expect(shows(user)).toEqual(['Kanban', 'Kanban board: To do', 'Kanban block: ', 'Board', 'Add to board', 'Boards of your notes']);
  });

  it('may be written in another language than English', () => {
    const own = { id: 'memo', enabled: true, custom: { name: 'メモ', name_localized: { en: 'Memo', zh: '备忘' }, base: 'b/', slots: [{ type: 'page', title: 'メモ' }] } };
    const name = (language) => ((app.language = language), customNav({ modules: [own] }, null)[0].label);
    expect(['ja', 'en', 'zh-Hans', 'zh-Hant'].map(name)).toEqual(['メモ', 'Memo', '备忘', '备忘']);
  });

  it('stay as they are for a module that brings no translations', () => {
    const plain = { id: 'hello', enabled: true, custom: { name: 'Hello', slots: [{ type: 'page', title: 'Hello' }, { type: 'settings' }] } };
    expect(translated(plain).custom).toMatchObject({ name: 'Hello', slots: [{ title: 'Hello' }, { type: 'settings' }] });
    expect(translated({ id: 'tasks' })).toEqual({ id: 'tasks' });
    expect([translated(undefined), customEntry(null, 'hello'), customModules({})]).toEqual([undefined, null, []]);
  });

  it('leave what the server sent alone, and are one object as long as nothing changes', () => {
    const m = kanban();
    const before = JSON.stringify(m);
    const user = { modules: [m] };
    const first = customEntry(user, 'kanban').custom;
    expect(customModules(user)[0].custom).toBe(first);
    expect(pageSlot(customEntry(user, 'kanban').custom)).toBe(pageSlot(first));
    app.language = 'en';
    expect(customEntry(user, 'kanban').custom.name).toBe('Kanban');
    expect(JSON.stringify(m)).toBe(before);
  });

  it('name the module in two menu entries that read the same', () => {
    const other = kanban();
    other.id = 'goals';
    other.custom = { ...other.custom, name: 'Goals', name_localized: { ja: '目標' }, slots: [{ type: 'panel', title: 'Chart', title_localized: { ja: 'ボード' } }] };
    const labels = () => noteMenuItems({ modules: [kanban(), other] }).map((i) => i.label);
    expect(labels()).toEqual(['ボード（カンバン）', 'Add to board', 'ボード（目標）']);
    app.language = 'en';
    expect(labels()).toEqual(['Board', 'Add to board', 'Chart']);
  });

  it('keep an open panel open and tell the module its own title in every language', async () => {
    const [panel] = noteMenuItems({ modules: [kanban()] });
    expect(panel.key).toBe('module:kanban:panel:Board');
    const win = { postMessage: vi.fn() };
    let hear;
    connectModule({ frame: { contentWindow: win }, module: { id: 'kanban', name: panel.info.name }, slot: panel.slot, ui: {}, acted: () => false, target: { addEventListener: (_, fn) => (hear = fn) } });
    hear({ source: win, data: { jsonrpc: '2.0', id: 1, method: 'host.hello' } });
    await new Promise((r) => setTimeout(r));
    expect(win.postMessage.mock.calls[0][0].result).toMatchObject({ module: { name: 'カンバン' }, slot: { type: 'panel', title: 'Board' } });
  });

  it('goes into who made a note, or changed it', () => {
    const user = { modules: [kanban()] };
    expect(madeBy('Kanban (module)', user)).toBe('カンバン（module）');
    expect(madeBy('Gone (module)', user)).toBe('Gone（module）');
    expect(madeBy('Kanban (module)', null)).toBe('Kanban（module）');
    expect(madeBy('Claude', user)).toBe('Claude');
  });
});
