import { beforeEach, describe, expect, it, vi } from 'vitest';
import { b, savedAs, under, words } from '../blocks/testing.js';
import { FORMAT, findPart, setLogic } from '../model/project.js';
import { codeOf } from '../model/logic.js';
import { takePart } from '../model/own.js';
import { makeEditor } from '../state/history.js';
import { TEMPLATES } from '../templates/index.js';
import { placeFor } from './actions.js';

const said = [];
const asked = [];
let answer;
let body;
let read = 0;
vi.mock('notes-kit/react', async () => {
  const { t, trouble } = await import('notes-kit');
  return { t, trouble, snack: (text, options) => said.push([text, options?.undo]), confirm: async (options) => (asked.push(options), answer) };
});
vi.mock('../state/parts.js', () => ({ partBody: async () => body(), readParts: () => void read++ }));
vi.mock('./DataThere.jsx', () => ({ DataThere: 'DataThere' }));
const { putIn } = await import('./putting.js');

const [count, tasks] = await Promise.all(['counter', 'reading'].map((id) => TEMPLATES.find((one) => one.id === id).load()));
const here = setLogic(tasks, 'main', { use: 'blocks', blocks: savedAs(under(b('when_opens'), b('say', { TEXT: words('Hello') }))) });
/** Puts a part in as the planner does, and says what came of it. */
async function put(project, own, { selected = null, from = 'other', meanwhile } = {}) {
  const editor = makeEditor(project);
  const order = [];
  const undo = () => order.push('undo');
  body = typeof own === 'function' ? own : () => own;
  const run = (fn) => {
    const done = fn(editor.project);
    editor.change(done.project);
    order.push('in');
    return true;
  };
  const show = async (Component, props) => {
    asked.push({ Component, ...props });
    meanwhile?.(editor);
    return answer;
  };
  const isIn = await putIn({ key: 'here', editor, show, undo }, { own: 'x', name: 'Mine', from }, { to: (p) => placeFor(p, 'main', selected, 'card'), run, onFetched: () => order.push('fetched') });
  return { isIn, editor, order };
}
beforeEach(() => {
  said.length = asked.length = 0;
  answer = undefined;
});

describe('putting in a part of one’s own', () => {
  it('is one step, and one back', async () => {
    const { isIn, editor, order } = await put(tasks, takePart(count, 'today').own);
    expect([isIn, order, asked]).toEqual([true, ['fetched', 'in'], []]);
    expect(findPart(editor.project, 'today')).toMatchObject({ screen: 'main', part: { type: 'card' } });
    expect(editor.project.data).toHaveProperty('count');
    expect(said.map(([text]) => text)).toEqual(['“Mine” is in']);
    const [[, takeBack]] = said;
    takeBack();
    expect(order).toEqual(['fetched', 'in', 'undo']);
    editor.undo();
    expect(editor.project).toBe(tasks);
    // (Once something else was done, that would be taken back.)
    editor.change({ ...tasks, name: 'Other' });
    takeBack();
    expect(order).toHaveLength(3);
  });
  it('asks first when its data could be that which is here', async () => {
    const { own } = takePart(count, 'today');
    const refused = await put(count, own);
    expect([refused.isIn, refused.editor.project]).toEqual([false, count]);
    expect(asked).toEqual([{ Component: 'DataThere', name: 'Mine', clashes: [{ name: 'count', same: true }], apart: ['count2'], first: 'apart' }]);
    answer = 'apart';
    expect(Object.keys((await put(count, own)).editor.project.data)).toEqual([...Object.keys(count.data), 'count2']);
    // (One that comes back to where it is from mostly means the same.)
    answer = 'join';
    const joined = await put(count, own, { from: 'here' });
    expect(asked.at(-1).first).toBe('join');
    expect(Object.keys(joined.editor.project.data)).toEqual(Object.keys(count.data));
  });
  it('goes into the project as it is once that is answered', async () => {
    answer = 'join';
    const { editor } = await put(count, takePart(count, 'today').own, { meanwhile: (now) => now.change({ ...now.project, name: 'Other' }) });
    expect(editor.project.name).toBe('Other');
    expect(findPart(editor.project, 'today2')).toBeTruthy();
  });
  it('makes blocks of code that comes to blocks', async () => {
    const { own } = takePart(count, 'today');
    const { code } = codeOf(own, 'main');
    const { isIn, editor } = await put(here, setLogic(own, 'main', { use: 'code', blocks: null, text: code }));
    expect([isIn, asked, editor.project.logic.main.use]).toEqual([true, [], 'blocks']);
    expect(codeOf(editor.project, 'main').code).toContain("when.pressed('less'");
  });
  it('asks before blocks become code', async () => {
    const own = setLogic(takePart(count, 'today').own, 'main', { use: 'code', text: "import { on } from './kit.js';\n\non('add', () => {});\n" });
    const refused = await put(here, own);
    expect([refused.isIn, refused.editor.project]).toEqual([false, here]);
    expect(asked[0].title).toMatch(/^This turns the blocks of “.+” into code$/);
    answer = true;
    const { editor } = await put(here, own);
    expect(editor.project.logic.main.use).toBe('code');
  });
  it('says what it can’t', async () => {
    const { own } = takePart(count, 'today');
    const nothing = async (raw, text) => {
      const { isIn, editor } = await put(tasks, raw);
      expect([!!isIn, editor.project, said.pop()[0]]).toEqual([false, tasks, text]);
    };
    await nothing({ ...own, format: FORMAT + 1 }, '“Mine” needs a newer module maker. Reload the app.');
    await nothing({ ...own, screens: { main: { ...own.screens.main, parts: [{ type: 'hologram', name: 'h', props: {} }] } } }, '“Mine” needs a newer module maker. Reload the app.');
    await nothing(() => Promise.reject(Object.assign(new Error('?'), { code: 'gone' })), '“Mine” was deleted on another device.');
    expect(read).toBe(1);
    await nothing(() => Promise.reject(new Error('?')), "That couldn't be fetched. Try again.");
    const [card] = own.screens.main.parts;
    await put(tasks, { ...own, screens: { main: { ...own.screens.main, parts: [{ ...card, parts: [...card.parts, { type: 'hologram', name: 'h', props: {} }] }] } } });
    expect(said.pop()[0]).toBe("“Mine” is in, without what this module maker doesn't know.");
  });
});
