import { expect, test } from 'vitest';
import drawQueue from './drawQueue';

const settle = () => new Promise((r) => setTimeout(r));

test('one at a time, from the page in view outwards, and none that left before its turn', async () => {
  let page = 5;
  const queue = drawQueue(() => page);
  const log = [];
  const ends = {};
  const ask = (n) => queue(n, () => (log.push(n), new Promise((r) => (ends[n] = r))));
  const leave = Object.fromEntries([3, 4, 5, 6, 7].map((n) => [n, ask(n)]));
  await settle();
  expect(log).toEqual([5]);
  ends[5]();
  await settle();
  expect(log).toEqual([5, 6]);
  leave[4]();
  page = 9; // scrolled on meanwhile
  ask(9);
  ends[6]();
  await settle();
  expect(log).toEqual([5, 6, 9]);
  ends[9]();
  await settle();
  ends[7]();
  await settle();
  expect(log).toEqual([5, 6, 9, 7, 3]);
});
