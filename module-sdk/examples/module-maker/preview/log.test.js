import { expect, it, vi } from 'vitest';
import { makeLog } from './log.js';

const row = (text, more) => ({ level: 'log', text, ...more });

it('counts the same one again instead of adding it', () => {
  const log = makeLog();
  log.add(row('a'), row('a'), row('b'), row('a'));
  expect(log.rows.map((r) => [r.text, r.times])).toEqual([['a', 2], ['b', 1], ['a', 1]]);
  log.add(row('a', { at: { file: 'main.js', line: 2 } }));
  expect(log.rows).toHaveLength(4); // (from another place)
});
it('keeps the newest ones', () => {
  const log = makeLog({ most: 3 });
  log.add(...['a', 'b', 'c', 'd', 'e'].map((text) => row(text)));
  expect(log.rows.map((r) => r.text)).toEqual(['c', 'd', 'e']);
});
it('counts the mistakes since the last start', () => {
  const log = makeLog();
  log.start();
  expect(log.rows).toEqual([]); // (nothing before it to be divided from)
  log.add({ level: 'error', text: 'x' }, { level: 'error', text: 'y' }, row('z'));
  expect(log.errors).toBe(2);
  log.start();
  log.start();
  expect(log.rows.filter((r) => r.level === 'start')).toHaveLength(1);
  expect(log.errors).toBe(0);
  log.add({ level: 'error', text: 'x' });
  expect(log.errors).toBe(1);
});
it('gives each row a name of its own, and new rows each time', () => {
  const log = makeLog();
  const heard = vi.fn();
  const stop = log.onChange(heard);
  log.add(row('a'), row('b'));
  const before = log.rows;
  log.add(row('c'));
  expect(log.rows).not.toBe(before);
  expect(new Set(log.rows.map((r) => r.id)).size).toBe(3);
  log.clear();
  expect(log.rows).toEqual([]);
  expect(heard).toHaveBeenCalledTimes(3);
  stop();
  log.add(row('d'));
  expect(heard).toHaveBeenCalledTimes(3);
});
