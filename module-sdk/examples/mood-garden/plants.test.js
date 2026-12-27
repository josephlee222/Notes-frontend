import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { monthsOf, weeksOf } from './days.js';
import { distance, hill, measure } from './land.js';
import { MOODS } from './moods.js';
import { BOX, HEIGHT, plant, PLANTS } from './plants.js';
import { nextVisitor, VISITORS, visitorsFor } from './visitors.js';
import { SMALL } from './year.js';

const seeds = Array.from({ length: 60 }, (_, i) => `2026-12-${i}`);
const broken = /NaN|undefined|Infinity|null/;

describe('plants', () => {
  it('there is one for every mood', () => {
    for (const m of MOODS) {
      expect(PLANTS[m.plant]).toBeTypeOf('function');
      expect(SMALL[m.plant]?.parts.length, `${m.plant} in the small gardens (year.js)`).toBeGreaterThan(0);
    }
    expect(Object.keys(HEIGHT).sort()).toEqual(Object.keys(PLANTS).sort());
  });
  for (const kind of Object.keys(PLANTS)) {
    it(`draws ${kind} whole, the same for a day and different from day to day`, () => {
      for (const seed of seeds) expect(plant(kind, seed)).not.toMatch(broken);
      expect(plant(kind, seeds[3])).toBe(plant(kind, seeds[3]));
      expect(new Set(seeds.map((s) => plant(kind, s))).size).toBe(seeds.length);
    });
  }
  it('stand in their box', () => expect(Math.max(...Object.values(HEIGHT))).toBeLessThan(-BOX.y));
});

describe('the land', () => {
  it('fits every month and every size, one hill below the other', () => {
    for (const [width, height] of [[320, 380], [390, 520], [832, 760], [600, 380]]) {
      for (const month of monthsOf('2026')) {
        const weeks = weeksOf(month).length;
        const land = measure(width, height, weeks, month, 18);
        for (let x = 0; x <= width; x += width / 14) {
          for (let w = 1; w < weeks; w++) expect(land.crest(w, x) - land.root(w - 1, x)).toBeGreaterThan(land.row * 0.3);
          expect(land.root(weeks - 1, x)).toBeLessThan(height - 30);
          // The number under a plant ends 20 px below its foot, and the next hill begins after that.
          for (let w = 1; w < weeks; w++) expect(land.crest(w, x) - land.root(w - 1, x)).toBeGreaterThan(20);
        }
        expect(hill(land, 0, 50, 300, month)).not.toMatch(broken);
      }
      expect(distance(measure(width, height, 5, 'a'), 'home')).not.toMatch(broken);
    }
  });
});

describe('visitors', () => {
  it('come one after the other', () => {
    expect(visitorsFor(0)).toEqual([]);
    expect(visitorsFor(12).map((v) => v.id)).toEqual(['butterfly', 'snail', 'bird']);
    expect(nextVisitor(0)).toMatchObject({ id: 'butterfly', left: 3 });
    expect(nextVisitor(28)).toBe(null); // (February has them all too)
    expect(VISITORS.map((v) => v.days)).toEqual([...VISITORS.map((v) => v.days)].sort((a, b) => a - b));
  });
});

it('the page asks for all of its files at once', () => {
  const fileOf = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
  const needs = (name, all = new Set()) => {
    for (const [, file] of fileOf(name).matchAll(/^import [^;]*?from '\.\/([\w-]+\.js)';/gms)) {
      if (all.has(file)) continue;
      all.add(file);
      if (file !== 'notes-sdk.js') needs(file, all);
    }
    return all;
  };
  const listed = [...fileOf('index.html').matchAll(/modulepreload" href="([\w-]+\.js)"/g)].map(([, file]) => file);
  expect(listed.sort()).toEqual([...needs('app.js')].sort());
});
