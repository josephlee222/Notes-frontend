import { describe, expect, it } from 'vitest';
import { around, boundsOf, fit, freePlace, held, overlap, pinched, plain, pulled, settled, toBoard, toScreen, zoomed } from './geometry.js';

const screen = { width: 400, height: 800 };
const near = (a, b) => Object.entries(b).forEach(([k, v]) => expect(a[k], k).toBeCloseTo(v, 6));

describe('places', () => {
  it('go from the board to the screen and back', () => {
    const view = { x: 30, y: -20, zoom: 1.7 };
    near(toBoard(view, screen, toScreen(view, screen, { x: 12, y: 99 })), { x: 12, y: 99 });
    near(toScreen(view, screen, { x: 30, y: -20 }), { x: 200, y: 400 });
  });
  it('stay under the pointer when it comes closer', () => {
    const view = { x: 5, y: 5, zoom: 1 };
    const at = { x: 33, y: 700 };
    near(toBoard(zoomed(view, screen, at, 2.5), screen, at), toBoard(view, screen, at));
    expect(zoomed(view, screen, at, 1000).zoom).toBe(4);
  });
  it('stay under two fingers', () => {
    const view = { x: 5, y: 5, zoom: 1 };
    const from = [{ x: 100, y: 100 }, { x: 200, y: 100 }];
    const to = [{ x: 90, y: 300 }, { x: 290, y: 300 }];
    const next = pinched(view, screen, from, to);
    expect(next.zoom).toBe(2);
    near(toBoard(next, screen, { x: 190, y: 300 }), toBoard(view, screen, { x: 150, y: 100 }));
  });
  it('have a box around them, turned or not', () => {
    near(boundsOf({ x: 10, y: 10, turn: 90, size: 2 }, { w: 10, h: 40 }), { left: -30, right: 50, top: 0, bottom: 20 });
    expect(around([])).toBe(null);
    expect(around([{ left: 0, top: 0, right: 1, bottom: 1 }, { left: -5, top: 3, right: 0, bottom: 9 }])).toEqual({ left: -5, top: 0, right: 1, bottom: 9 });
    expect(overlap({ left: 0, top: 0, right: 10, bottom: 10 }, { left: 5, top: 5, right: 20, bottom: 20 })).toBe(25);
  });
  it('are all seen in the view that fits, beside what lies over it', () => {
    const bounds = { left: 0, top: 0, right: 1000, bottom: 200 };
    const view = fit(bounds, screen, { top: 20, right: 20, bottom: 120, left: 20 });
    near(toScreen(view, screen, { x: 0, y: 100 }), { x: 20, y: 350 });
    near(toScreen(view, screen, { x: 1000, y: 100 }), { x: 380, y: 350 });
    expect(fit({ left: 0, top: 0, right: 5, bottom: 5 }, screen, { top: 0, right: 0, bottom: 0, left: 0 }).zoom).toBe(1);
    const wide = fit({ left: -10000, top: 0, right: 10000, bottom: 5 }, screen, { top: 0, right: 0, bottom: 0, left: 0 });
    expect(wide.zoom).toBeCloseTo(0.02);
    expect(zoomed(wide, screen, { x: 0, y: 0 }, 0.5).zoom).toBe(wide.zoom);
    expect(zoomed(wide, screen, { x: 0, y: 0 }, 2).zoom).toBeCloseTo(0.04);
    expect(fit(null, screen, { top: 0, right: 0, bottom: 0, left: 0 })).toEqual({ x: 0, y: 0, zoom: 1 });
  });
  it('are never lost', () => {
    const view = held({ x: 1e6, y: -1e6, zoom: 1 }, screen, { left: 0, top: 0, right: 100, bottom: 100 });
    expect(view).toEqual({ zoom: 1, x: 280, y: -360 });
  });
});

describe('a thing', () => {
  const item = { x: 50, y: 0, turn: 10, size: 1 };
  it('follows two fingers', () => {
    const next = pulled(item, [{ x: 0, y: 0 }, { x: 100, y: 0 }], [{ x: 0, y: 0 }, { x: 0, y: 200 }]);
    near(next, { x: 0, y: 100, turn: 100, size: 2 });
    near(pulled(item, [{ x: 0, y: 0 }, { x: 10, y: 0 }], [{ x: 5, y: 5 }, { x: 15, y: 5 }]), { x: 55, y: 5, turn: 10, size: 1 });
    expect(pulled(item, [{ x: 0, y: 0 }, { x: 1, y: 0 }], [{ x: 0, y: 0 }, { x: 1000, y: 0 }]).size).toBe(10);
  });
  it('settles when it is nearly straight', () => {
    expect([settled(3), settled(-2), settled(87), settled(-176.5), settled(30)]).toEqual([0, 0, 90, -180, 30]);
    expect([plain(190), plain(-190), plain(720)]).toEqual([-170, 170, 0]);
  });
  it('finds a place of its own', () => {
    const box = { w: 100, h: 100 };
    const taken = [];
    for (let i = 0; i < 8; i++) {
      const p = freePlace({ x: 0, y: 0 }, box, taken, { x: 180, y: 300 });
      const mine = { left: p.x - 50, right: p.x + 50, top: p.y - 50, bottom: p.y + 50 };
      for (const b of taken) expect(overlap(mine, b)).toBeLessThan(450);
      taken.push(mine);
    }
    expect(Math.abs(freePlace({ x: 0, y: 0 }, box, taken, { x: 10, y: 10 }).x)).toBeLessThanOrEqual(10);
  });
});
