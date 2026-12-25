import { describe, expect, it } from 'vitest';
import { pick } from './framePool';

const b = (id, over) => ({ id, visible: false, near: false, has: false, distance: 0, seen: 0, ...over });
const ids = (list) => list.map((x) => x.id);

describe('module frame pool', () => {
  it('gives frames to blocks on screen first, nearest first', () => {
    const got = pick([b('far'), b('near', { near: true, distance: 500 }), b('b', { near: true, visible: true, distance: 200 }), b('a', { near: true, visible: true, distance: 20 })], 3);
    expect(ids(got)).toEqual(['a', 'b', 'near']);
  });

  it('keeps running frames instead of swapping them between blocks that are equally in view', () => {
    const got = pick([b('new', { near: true, visible: true, distance: 1 }), b('running', { near: true, visible: true, has: true, distance: 300 })], 1, 1);
    expect(ids(got)).toEqual(['running']);
  });

  it('takes a frame from a block off screen for one on screen', () => {
    const got = pick([b('off', { near: true, has: true }), b('on', { near: true, visible: true })], 1);
    expect(ids(got)).toEqual(['on']);
  });

  it('keeps the frames seen last when there is room, and never starts one far away', () => {
    const got = pick([b('old', { has: true, seen: 1 }), b('recent', { has: true, seen: 5 }), b('never'), b('on', { visible: true, near: true })], 2);
    expect(ids(got)).toEqual(['on', 'recent']);
  });

  it('never picks more than the limit', () => {
    const many = (over) => Array.from({ length: 20 }, (_, i) => b(i, { near: true, distance: i, ...over(i) }));
    expect(pick(many(() => ({})))).toHaveLength(6);
    expect(pick(many((i) => ({ visible: i < 4 })))).toHaveLength(6);
    // More than that only for blocks that are on screen together.
    expect(ids(pick(many((i) => ({ visible: i < 9 }))))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(pick(many(() => ({ visible: true })))).toHaveLength(12);
  });
});
