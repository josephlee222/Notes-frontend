// What happens on the way from code to blocks: at once, after a question, or not at all.
import { beforeEach, expect, it, vi } from 'vitest';
import { show, snack } from 'notes-kit/react';
import { newProject, setLogic } from '../model/project.js';
import { makeEditor } from '../state/history.js';
import { turnToBlocks } from './turnToBlocks.jsx';

vi.mock('notes-kit/react', async (original) => ({ ...(await original()), show: vi.fn(), snack: vi.fn() }));

const OLD = { blocks: { languageVersion: 0, blocks: [] } };
let open;
const start = (text, more) => {
  const editor = makeEditor(setLogic(newProject({ name: 'A', places: ['page'] }), 'main', { use: 'code', text, ...more }));
  open = { editor, project: editor.project, change: editor.change, undo: editor.undo, setView: vi.fn() };
  return turnToBlocks(open, 'main');
};
const logic = () => open.editor.project.logic.main;
beforeEach(() => void vi.clearAllMocks());

it('turns all of it at once, and one step brings the code back', async () => {
  await start("when.pressed('go', () => {\n  toast('Hello');\n});");
  expect(show).not.toHaveBeenCalled();
  expect(logic()).toMatchObject({ use: 'blocks', text: '' });
  expect(JSON.stringify(logic().blocks)).toContain('Hello');
  snack.mock.calls[0][1].undo();
  expect(logic()).toMatchObject({ use: 'code', text: expect.stringContaining('Hello') });
});
it('asks when some of it stays code', async () => {
  const code = "when.pressed('go', () => {\n  toast('Hello');\n  toast('a'.padEnd(3));\n});";
  show.mockResolvedValue(null);
  await start(code);
  expect(show.mock.calls[0][1].left).toMatchObject([{ line: 3 }]);
  expect(logic().use).toBe('code');
  show.mockResolvedValue(true);
  await start(code);
  expect(logic().use).toBe('blocks');
});
it('says why it stays code, and leads to the line or to the old blocks', async () => {
  const code = "when.pressed('go', () => toast('Hello'));\nif (1) toast('Hello');";
  show.mockResolvedValue('line');
  await start(code);
  expect(show.mock.calls[0][1]).toMatchObject({ why: expect.stringContaining('Line 2'), hasOld: false });
  expect(open.setView).toHaveBeenCalledWith({ reveal: { line: 2 } });
  expect(logic().use).toBe('code');
  show.mockResolvedValue('old');
  await start(code, OLD);
  expect(show.mock.calls[1][1].hasOld).toBe(true);
  expect(logic()).toMatchObject({ use: 'blocks', text: '', ...OLD });
});
it('begins with no blocks where there is no code', async () => {
  await start(' \n');
  expect(logic()).toMatchObject({ use: 'blocks', text: '' });
  expect(snack).not.toHaveBeenCalled();
});
