// A PDF is read once however many show it, and let go of when nobody does any more.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { takePdf } from './pdfDoc';

let tasks;
const load = async () => ({
  getDocument: ({ url }) => {
    const task = { url, destroy: vi.fn(), promise: url.includes('broken') ? Promise.reject(new Error('broken')) : Promise.resolve({ url }) };
    tasks.push(task);
    return task;
  },
});
beforeEach(() => {
  tasks = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

test('the preview and the viewer share one document, which goes a while after the last of them', async () => {
  const preview = takePdf('/a.pdf', load);
  const viewer = takePdf('/a.pdf', load);
  expect(await preview.doc).toBe(await viewer.doc);
  viewer.release();
  viewer.release(); // twice counts once
  await vi.advanceTimersByTimeAsync(60_000);
  expect(tasks[0].destroy).not.toHaveBeenCalled();
  preview.release();
  await vi.advanceTimersByTimeAsync(1000);
  const again = takePdf('/a.pdf', load);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(tasks).toHaveLength(1);
  expect(tasks[0].destroy).not.toHaveBeenCalled();
  again.release();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(tasks[0].destroy).toHaveBeenCalledTimes(1);
  await takePdf('/a.pdf', load).doc;
  expect(tasks).toHaveLength(2);
});

test('one that failed is tried again the next time', async () => {
  const first = takePdf('/broken.pdf', load);
  await expect(first.doc).rejects.toThrow('broken');
  expect(tasks[0].destroy).toHaveBeenCalled();
  first.release();
  await expect(takePdf('/broken.pdf', load).doc).rejects.toThrow('broken');
  expect(tasks).toHaveLength(2);
});

test('nobody waits any more before pdf.js itself is there: nothing is downloaded', async () => {
  let arrive;
  const slow = () => new Promise((r) => (arrive = r));
  const a = takePdf('/b.pdf', slow);
  a.doc.catch(() => {});
  a.release();
  await vi.advanceTimersByTimeAsync(60_000);
  arrive(await load());
  await expect(a.doc).rejects.toThrow();
  expect(tasks).toHaveLength(0);
});

test('a file with a password asks everyone who shows it, again after a wrong one, and is open for all once it is right', async () => {
  let unlock;
  const tried = [];
  const locked = async () => ({
    getDocument: ({ url }) => {
      tasks.push({ destroy: vi.fn(), promise: new Promise((r) => (unlock = () => r({ url }))) });
      return tasks.at(-1);
    },
  });
  const card = takePdf('/locked.pdf', locked);
  const asked = [];
  card.onPassword((ask) => asked.push(ask.wrong));
  await vi.advanceTimersByTimeAsync(0);
  const give = (password) => {
    tried.push(password);
    if (password === 'kitten42') unlock();
    else tasks[0].onPassword(give, 2);
  };
  tasks[0].onPassword(give, 1);
  const viewer = takePdf('/locked.pdf', locked);
  let ask;
  const forget = viewer.onPassword((a) => (ask = a)); // it comes later, and hears of it at once
  expect(ask.wrong).toBe(false);
  ask.give('nope');
  expect(ask.wrong).toBe(true);
  expect(asked).toEqual([false, true]);
  forget();
  ask.give('kitten42');
  expect(await viewer.doc).toBe(await card.doc);
  expect(tried).toEqual(['nope', 'kitten42']);
  await vi.advanceTimersByTimeAsync(0);
  const later = vi.fn();
  takePdf('/locked.pdf', locked).onPassword(later);
  expect(later).not.toHaveBeenCalled(); // it is open by now
});
