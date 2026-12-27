import { expect, it, vi } from 'vitest';
import CASES from './tasks.cases.json';

let note;
vi.mock('./notes', () => ({
  createNote: vi.fn(),
  updateNote: async (_, fn) => {
    const patch = fn(note);
    return patch && (note = { ...note, ...patch });
  },
}));
vi.mock('./lockedText', () => ({ isLocked: () => false }));
const { renameTask, setDone, setDue, tasksIn } = await import('./tasks');

it.each(CASES)('finds the tasks in %j', (content, tasks) => {
  // (The same cases as the server's: Notes-backend tests/task_cases.json.)
  expect(tasksIn(content).map((x) => [x.line, x.done, x.text, x.due, x.parentText])).toEqual(tasks);
});

const change = async (content, fn, n = 0) => {
  note = { id: 'n', content };
  await fn({ ...tasksIn(content)[n], note });
  return note.content;
};

it('changes a date where it stands, so that it stays the one that counts', async () => {
  const to = (d) => (x) => setDue(x, d);
  expect(await change('- [ ] a', to('2026-02-02'))).toBe('- [ ] a 📅 2026-02-02');
  expect(await change('- [ ] pay due:2026-01-02 for **it**', to('2026-02-02'))).toBe('- [ ] pay 📅 2026-02-02 for **it**');
  expect(await change('- [ ] a 📅 2026-01-02 or 📅 2026-01-05', to('2026-02-02'))).toBe('- [ ] a 📅 2026-02-02 or 📅 2026-01-05');
  expect(await change('- [ ] pay **📅 2026-01-02**', to(null))).toBe('- [ ] pay');
  expect(await change('- [ ] 📅 2026-01-02', to(null))).toBe('- [ ] ');
});

it('ticks, renames and dates a task in a quote or a file from Windows', async () => {
  expect(await change('> - [ ] a\n> - [ ] b', (x) => setDone(x, true), 1)).toBe('> - [ ] a\n> - [x] b');
  expect(await change('- [ ] a\r\n- [ ] b\r\n', (x) => setDue(x, '2026-02-02'))).toBe('- [ ] a 📅 2026-02-02\r\n- [ ] b\r\n');
  expect(await change('> 1. [ ] a 📅 2026-01-02\r\n', (x) => renameTask(x, 'b'))).toBe('> 1. [ ] b 📅 2026-01-02\r\n');
  expect(await change('- [ ] a 📅 2026-01-02', (x) => renameTask(x, 'b 📅 2026-02-02'))).toBe('- [ ] b 📅 2026-02-02');
});
