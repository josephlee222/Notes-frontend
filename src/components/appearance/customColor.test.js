import { expect, test } from 'vitest';
import { ACCENTS, toLch } from '../../palette';
import { colourOf, findHex, hueName, HUES, moved, readHex, saturations, slidersOf, unfinished } from './customColor';

test('a colour is the same after it was put on the sliders', () => {
  const some = ['#000000', '#ffffff', '#808080', '#010101', '#fefefe', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff', '#11858a', ...Object.values(ACCENTS)];
  for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) some.push(`#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`);
  let seed = 7;
  for (let i = 0; i < 2000; i++) some.push(`#${(seed = (seed * 48271) % 0x7fffffff).toString(16).padStart(8, '0').slice(-6)}`);
  expect(some.filter((hex) => colourOf(slidersOf(hex)) !== hex)).toEqual([]);
});

test('a slider changes what it says, and the other one stays where it is', () => {
  const blue = slidersOf(ACCENTS.blue);
  const green = moved(blue, { hue: 145 });
  expect(green.saturation).toBe(blue.saturation);
  const [, chroma, hue] = toLch(colourOf(green));
  expect(hue).toBeCloseTo(145, 0);
  expect(chroma).toBeGreaterThan(0.12);
  expect(toLch(colourOf(moved(blue, { saturation: 0 })))[1]).toBeLessThan(0.001);
  // All of the slider does something: from half of it on, the colour goes on getting stronger.
  const [half, full] = [0.5, 1].map((saturation) => toLch(colourOf(moved(slidersOf(ACCENTS.teal), { saturation })))[1]);
  expect(full / half).toBeGreaterThan(1.8);
});

test('grey, black and white become a colour when a hue is chosen', () => {
  for (const hex of [ACCENTS.grey, '#000000', '#ffffff']) {
    const [light, chroma] = toLch(colourOf(moved(slidersOf(hex), { hue: 260 })));
    expect(chroma).toBeGreaterThan(0.08);
    expect(light).toBeGreaterThan(0.4);
    expect(light).toBeLessThan(0.75);
  }
});

test('grey, black and white have no saturation, and a track that shows where there is some', () => {
  for (const hex of ['#ffffff', '#fefefe', '#808080', '#000000']) {
    const sliders = slidersOf(hex);
    expect(sliders.saturation).toBe(0);
    const track = saturations(sliders).split(', ').map((c) => toLch(c)[1]);
    expect(track[6]).toBeGreaterThan(track[0] + 0.05);
  }
  expect(slidersOf('#808081').saturation).toBeGreaterThan(0);
});

test('the tracks are made of colours', () => {
  expect(HUES.split(', ')).toHaveLength(25);
  expect(HUES.split(', ')[24]).toBe(HUES.split(', ')[0]);
  expect(saturations(slidersOf('#11858a')).split(', ').every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
});

test('hex codes as people write them', () => {
  for (const text of ['#1188cc', '1188CC', ' #18C ', '18c', '＃１１８８ＣＣ']) expect(readHex(text)).toBe('#1188cc');
  for (const text of ['', '#', '#12', '#12345', '#1234567', 'blue', '#11g']) expect(readHex(text)).toBe(null);
  expect(['', '#', '#1', '12', '#1234', '12345'].every(unfinished)).toBe(true);
  expect(['x', '#1g', '1234567', '##'].some(unfinished)).toBe(false);
});

test('a hex code in pasted text', () => {
  for (const text of ['color: #1188CC;', '#1188CCFF', 'add #1188cc', 'Blue (1188cc)', '18C', '"#18c"']) expect(findHex(text)).toBe('#1188cc');
  for (const text of ['add a bed', 'rgb(1, 2, 3)', '#12', '1234567']) expect(findHex(text)).toBe(null);
});

test('a hue has the name of the closest colour', () => {
  expect([0, 30, 50, 80, 150, 190, 262, 290, 355].map(hueName)).toEqual(['pink', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'purple', 'pink']);
});
