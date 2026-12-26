import { expect, it, vi } from 'vitest';

let session = new AbortController();
const upload = vi.fn((file, kind, progress, signal) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('stopped')))));
vi.mock('../api', () => ({ Api: { upload: (...x) => upload(...x) } }));
let working;
vi.mock('../appUpdate', () => ({ holdUpdate: (f) => (working = f) }));
vi.mock('../notes', () => ({ updateNote: vi.fn() }));
vi.mock('../session', () => ({ sessionSignal: () => session.signal }));
vi.mock('./shrink', () => ({ shrinkPhoto: async (f) => f }));
const { activeUploads, addUploads, uploadsInto } = await import('./queue');

const file = (name) => ({ name, type: 'application/pdf', size: 9 });
const settle = () => new Promise((r) => setTimeout(r));

it('nothing that waits its turn goes out after signing out', async () => {
  const notify = vi.fn();
  addUploads('a', [1, 2, 3, 4, 5].map((n) => file(`${n}.pdf`)), { notify });
  await settle();
  expect(upload).toHaveBeenCalledTimes(2);
  expect([uploadsInto('a'), uploadsInto('b'), working()]).toEqual([true, false, true]);
  session.abort();
  session = new AbortController();
  await settle();
  expect(upload).toHaveBeenCalledTimes(2);
  expect([activeUploads(), working()]).toEqual([0, false]);
  addUploads('b', [file('next.pdf')], { notify }); // the next account's
  await settle();
  expect(upload).toHaveBeenCalledTimes(3);
});
