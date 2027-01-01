import { describe, expect, it } from 'vitest';
import { nextOf } from './arrows.js';

const box = (left, top, width = 100, height = 40) => ({ left, top, right: left + width, bottom: top + height });
// Two groups, the first with three in two columns, with a heading between them
const boxes = [box(0, 0), box(108, 0), box(0, 48), box(0, 120), box(108, 120)];

describe('the arrow keys between buttons', () => {
  it('go on to the side in the order they have, and not out of it', () => {
    expect(nextOf(boxes, 1, 'ArrowRight')).toBe(2);
    expect(nextOf(boxes, 2, 'ArrowLeft')).toBe(1);
    expect(nextOf(boxes, 0, 'ArrowLeft')).toBe(0);
    expect(nextOf(boxes, 4, 'ArrowRight')).toBe(4);
  });
  it('go up and down to the closest one in the next row', () => {
    expect(nextOf(boxes, 0, 'ArrowDown')).toBe(2);
    expect(nextOf(boxes, 1, 'ArrowDown')).toBe(2);
    expect(nextOf(boxes, 2, 'ArrowDown')).toBe(3);
    expect(nextOf(boxes, 4, 'ArrowUp')).toBe(2);
    expect(nextOf(boxes, 3, 'ArrowDown')).toBe(3);
  });
  it('know the ends, and leave other keys alone', () => {
    expect(nextOf(boxes, 2, 'Home')).toBe(0);
    expect(nextOf(boxes, 2, 'End')).toBe(4);
    expect(nextOf(boxes, 2, 'a')).toBe(-1);
  });
});
