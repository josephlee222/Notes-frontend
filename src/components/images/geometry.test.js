import { describe, expect, it } from 'vitest';
import { fitted, give, giveZoom, kept, maxZoom, tapZoom, turn, wheeled, zoomAt } from './geometry';

const W = 400;
const H = 800;

describe('fitted', () => {
  it('shows all of a picture, no larger than its own pixels', () => {
    expect(fitted([4000, 3000], W, H)).toEqual({ w: 400, h: 300, s: 0.1 });
    expect(fitted([1000, 4000], W, H)).toEqual({ w: 200, h: 800, s: 0.2 });
    expect(fitted([40, 30], W, H)).toEqual({ w: 40, h: 30, s: 1 });
  });

  it('fills the screen with a copy of a larger one', () => {
    expect(fitted([200, 100, 1], W, H)).toEqual({ w: 400, h: 200, s: 2 });
  });
});

describe('zoom', () => {
  it('goes to 4 times, or to two pixels of the screen for each of the picture', () => {
    expect(maxZoom({ s: 1 }, 3)).toBe(4);
    expect(maxZoom({ s: 0.1 }, 2)).toBe(10);
  });

  it('goes to the width of the screen with a double tap on a long screenshot, and at least to twice', () => {
    expect(tapZoom({ w: 100, h: 800, s: 0.1 }, W, H, 20)).toBe(4);
    expect(tapZoom({ w: 380, h: 800, s: 0.3 }, W, H, 20)).toBe(2);
    expect(tapZoom({ w: 400, h: 50, s: 0.5 }, W, H, 4)).toBe(2); // 16 times would only be blurred
  });

  it('goes with the fingers on a trackpad, and in even steps with a mouse', () => {
    // What a browser says of fingers that move apart to twice the distance, in ten steps
    const steps = Array(10).fill(-100 * Math.log(2 ** 0.1));
    expect(steps.reduce((k, dy) => k * wheeled(dy, true), 1)).toBeCloseTo(2);
    expect(wheeled(-120, true)).toBeCloseTo(1.22, 2);
    expect(wheeled(-100, false)).toBe(wheeled(-1000, false));
    expect(wheeled(100, false) * wheeled(-100, false)).toBeCloseTo(1);
  });

  it('keeps what is under the fingers there', () => {
    const view = { x: 30, y: -20, k: 1.5 };
    const p = { x: 80, y: 120 };
    const q = { x: 60, y: 140 };
    const next = zoomAt(view, 3, p, q);
    // The same place of the picture, before and after
    expect((q.x - next.x) / next.k).toBeCloseTo((p.x - view.x) / view.k);
    expect((q.y - next.y) / next.k).toBeCloseTo((p.y - view.y) / view.k);
  });

  it('gives a little past its ends', () => {
    expect(giveZoom(2, 4)).toBe(2);
    expect(giveZoom(8, 4)).toBeGreaterThan(4);
    expect(giveZoom(8, 4)).toBeLessThan(5);
    expect(giveZoom(0.5, 4)).toBeGreaterThan(0.5);
  });
});

describe('ends', () => {
  const fit = { w: 400, h: 300 };

  it('leaves no dark that need not be there, and a picture that fits in the middle', () => {
    expect(kept({ x: 900, y: 50, k: 2 }, fit, W, H)).toEqual({ x: 200, y: 0, k: 2 });
    expect(kept({ x: -150, y: 0, k: 2 }, fit, W, H)).toEqual({ x: -150, y: 0, k: 2 });
  });

  it('gives ever less to a finger that pulls on', () => {
    expect(give(0, W)).toBe(0);
    expect(give(100, W)).toBeLessThan(100);
    expect(give(-100, W)).toBe(-give(100, W));
    expect(give(200, W) - give(100, W)).toBeLessThan(give(100, W));
  });
});

describe('turn', () => {
  it('goes on after a flick or a long way, and back for a finger that turned round', () => {
    expect(turn(-40, -0.6, W)).toBe(1);
    expect(turn(40, 0.6, W)).toBe(-1);
    expect(turn(-200, 0, W)).toBe(1);
    expect(turn(-60, 0, W)).toBe(0);
    expect(turn(-200, 0.6, W)).toBe(0);
  });
});
