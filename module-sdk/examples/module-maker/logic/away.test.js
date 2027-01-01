import { beforeEach, expect, it } from 'vitest';
import { watchAway } from './away.js';

let time;
let said;
let seen;
let trace;
const run = (lit) => {
  trace.state = { lit: new Map(Object.entries(lit).map(([file, places]) => [file, new Set(places)])) };
  trace.tell();
};
beforeEach(() => {
  [time, said, seen] = [100_000, [], true];
  trace = { state: { lit: new Map() }, onChange: (fn) => ((trace.tell = fn), () => (trace.tell = () => {})) };
  trace.stop = watchAway(trace, { file: 'main.js', inSight: () => seen, say: (what) => said.push(what), now: () => time });
});

it('says where it runs when that is another screen, and the last of it', () => {
  run({ 'main.js': ['a'], 'settings.js': ['b', 'c'] });
  expect(said).toEqual([{ file: 'settings.js', at: 'c' }]);
});
it('is quiet about what can be seen', () => {
  run({ 'main.js': ['a', 'b'] });
  run({});
  expect(said).toEqual([]);
  seen = false;
  run({ 'main.js': ['a', 'b'] });
  expect(said).toEqual([{ file: 'main.js', at: 'b' }]);
});
it('only speaks when something else lights, not with every other change', () => {
  run({ 'settings.js': ['b'] });
  trace.tell();
  expect(said).toHaveLength(1);
});
it("doesn't go on about what runs every second", () => {
  for (let i = 0; i < 60; i++) {
    run({ 'settings.js': [1] });
    time += 1000;
  }
  expect(said).toHaveLength(12);
  time += 5000; // (after a rest it is news again)
  run({ 'settings.js': [1] });
  expect(said).toHaveLength(13);
});
it('ends', () => {
  trace.stop();
  run({ 'settings.js': ['b'] });
  expect(said).toEqual([]);
});
