// @vitest-environment jsdom
// The note beside a panel, or whose menu it was: what code gets of it, and how often it is told.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const wait = (ms = 60) => new Promise((done) => setTimeout(done, ms));
const PLACES = { panel: { type: 'panel' }, action: { type: 'note_action' } };

/** A module that runs beside a note. app.note is that note, app.fails what reading it says, app.changed() tells the module. */
async function run(place, code, { fails = null, parts = [] } = {}) {
  vi.resetModules();
  const app = { fails, closed: 0, said: [], note: { id: 'n1', title: 'Trip', content: 'Tickets', permission: 'owner', updated_at: '1' } };
  const listeners = [];
  const context = () => ({ note: { id: app.note.id, permission: 'owner', updated_at: app.note.updated_at } });
  app.changed = () => listeners.forEach((fn) => fn(context()));
  const nothing = () => () => {};
  const notes = {
    get: vi.fn(async () => {
      if (app.fails) throw Object.assign(new Error('no'), { code: app.fails, data: {} });
      return { ...app.note };
    }),
    update(fields) {
      app.note = { ...app.note, ...fields, updated_at: `${+app.note.updated_at + 1}` };
      app.changed();
    },
    onChange: nothing,
  };
  const hello = { slot: PLACES[place], language: 'en', granted: ['notes.read', 'notes.write'], context: context() };
  const sdk = { notes, context, connect: async () => hello, fitHeight: vi.fn(), onContext: (fn) => (listeners.push(fn), fn(context())), onTheme: nothing, theme: () => null, block: {}, storage: {}, bar: { here: false, cover: nothing }, ui: { close: () => app.closed++, reveal: async () => {}, toast: async (text) => void app.said.push(text) } };
  vi.doMock('notes-sdk', () => sdk);
  const kit = await import('./kit.js');
  code(kit, app, notes);
  await kit.start({ title: 'Run', data: {}, words: {}, screens: { main: { title: '', parts, bar: [] } }, places: { [place]: ['main'] } }, place);
  await wait();
  return { ...app, kit, notes, get closed() { return app.closed; }, app };
}

beforeEach(() => {
  document.body.replaceChildren();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('the note beside', () => {
  it('is nothing when it can not be read, and never one without its text', async () => {
    const heard = [];
    const { kit, app } = await run('panel', ({ when }) => when.noteChange((note) => heard.push(note.content)), { fails: 'network' });
    expect([kit.note(), heard]).toEqual([undefined, []]);
    app.fails = null;
    app.changed();
    await wait();
    expect([kit.note().content, heard]).toEqual(['Tickets', ['Tickets']]);
  });
  it('is told again when it changes, in a panel', async () => {
    const heard = [];
    const { notes } = await run('panel', ({ when }) => when.noteChange((note) => heard.push(note.content)));
    notes.update({ content: 'Tickets, hotel' });
    await wait();
    expect(heard).toEqual(['Tickets', 'Tickets, hotel']);
  });
  it('is told once to a menu action that shows nothing, also when that changes it, and then it is gone', async () => {
    let times = 0;
    const act = async (kit, app, notes) => {
      times++;
      notes.update({ content: `${app.note.content}!` });
      await wait(20);
    };
    const { app } = await run('action', (kit, one, notes) => kit.when.noteChange(() => act(kit, one, notes)));
    await wait();
    expect([times, app.note.content, app.closed]).toEqual([1, 'Tickets!', 1]);
  });
  it('begins with the cursor in the field that a menu action asks for: its window is not open yet then', async () => {
    const parts = ['first', 'second'].map((name) => ({ type: 'textField', name, props: { label: name } }));
    await run('action', ({ when, part }) => when.opens(() => part('second').focus()), { parts });
    expect([...document.querySelectorAll('[data-focus]')]).toEqual([document.querySelectorAll('main input')[1]]);
  });
  it('lets the app say what a menu action that shows nothing has to say: nobody sees its page', async () => {
    const { app } = await run('action', ({ when, toast }) => when.opens(() => (toast('Added'), Promise.reject(new Error('no')))));
    await wait();
    expect([app.said, document.querySelector('.snack'), app.closed]).toEqual([['Added', "Something in this module didn't work."], null, 1]);
  });
});
