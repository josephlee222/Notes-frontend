// The colours that are made from an accent, measured: whatever somebody chooses or types in has to be readable everywhere. (What
// the theme makes of them is in theme.test.js.)
import { describe, expect, it } from 'vitest';
import { grey } from '@mui/material/colors';
import { emphasize, getContrastRatio } from '@mui/material/styles';
import { ACCENTS, accentHex, alike, colorsOf, fromLch, toLch } from './palette';

// The whole cube of colours in steps of a fifth (so black, white, yellow, magenta and everything between), greys, the loudest
// colours of screens and markers, and the ones that are hard for another reason.
const STEPS = ['00', '33', '66', '99', 'cc', 'ff'];
const CUBE = STEPS.flatMap((r) => STEPS.flatMap((g) => STEPS.map((b) => `#${r}${g}${b}`)));
const GREYS = Array.from({ length: 32 }, (_, i) => `#${(8 * i + 4).toString(16).padStart(2, '0').repeat(3)}`);
const LOUD = ['#39ff14', '#ccff00', '#ff10f0', '#00f0ff', '#ff5f1f', '#bc13fe', '#fe019a', '#dfff00'];
const HARD = ['#0a1a5c', '#000080', '#996699', '#808000', '#795548', '#fffff0', '#010101', '#ffb301'];
const SEEDS = [...Object.keys(ACCENTS), ...CUBE, ...GREYS, ...LOUD, ...HARD];
const THEMES = { light: { mode: 'light' }, dark: { mode: 'dark' }, black: { mode: 'dark', black: true } };
const LOOKS = Object.entries(THEMES).map(([theme, as]) => [theme, SEEDS.flatMap((accent) => [false, true].map((tinted) => [`${accent}${tinted ? ', tinted' : ''}`, colorsOf({ ...as, accent, tinted }), tinted]))]);

/** Every look with less than this, so a failure names them all. */
const below = (looks, least, measure) => looks.flatMap(([name, c]) => Object.entries(measure(c)).flatMap(([what, v]) => (v < least ? [`${name}: ${what} ${v.toFixed(2)}`] : [])));

describe('amber', () => {
  const AS_ALWAYS = {
    light: {
      accent: '#ffb300', accentHover: '#ffa000', onAccent: '#1f1a00', primary: '#8A5A00', primaryDark: '#6B4500', primaryLight: '#FFE082', onPrimary: '#ffffff', primaryContainer: '#FFE082', onPrimaryContainer: '#261900', snackAction: '#ffca28',
      background: '#f5f5f5', paper: '#ffffff', surface: '#f5f5f5', surfaceScrolled: '#eeeeee', surfaceSearch: '#e6e6e6', sheet: '#ffffff', menu: '#ffffff', border: '#e0e0e0', desk: '#e4e4e4', grey,
    },
    dark: {
      accent: '#ffb300', accentHover: '#ffa000', onAccent: '#1f1a00', primary: '#ffb300', primaryDark: '#ff8f00', primaryLight: '#ffd54f', onPrimary: '#1f1a00', primaryContainer: '#4d3d10', onPrimaryContainer: '#FFE082', snackAction: '#8A5A00',
      background: '#1c1c1c', paper: '#262626', surface: '#212121', surfaceScrolled: '#2a2a2a', surfaceSearch: '#2f2f2f', sheet: '#2b2b2b', menu: '#303030', border: '#424242', desk: '#1b1b1b', grey,
    },
  };
  it.each(['light', 'dark'])('is exactly the app as it was before there was a choice, in the %s theme', (mode) => {
    for (const accent of [undefined, 'amber', '#ffb300', '#FFB300']) expect(colorsOf({ mode, accent }), accent).toEqual(AS_ALWAYS[mode]);
    expect(colorsOf({ mode, accent: 'amber', tinted: false, black: mode === 'light' })).toEqual(AS_ALWAYS[mode]); // (black is for the dark theme)
  });

  it('is what anything odd gives', () => {
    for (const odd of [undefined, null, '', 'mauve', 'Blue', '#fff', '#12345g', '#1234567', 'red;', 'constructor', '__proto__', 7, true, {}, []]) expect(accentHex(odd), String(odd)).toBe('#ffb300');
    expect([accentHex('blue'), accentHex('#ABCDEF')]).toEqual(['#2b6be4', '#abcdef']);
  });
});

describe.each(LOOKS)('any accent in the %s theme', (theme, looks) => {
  const dark = theme !== 'light';

  it('gives plain hex codes, which MUI can calculate with and a module is told', () => {
    for (const [name, { grey: greys, ...c }] of looks) expect(Object.entries({ ...c, ...greys }).filter(([, v]) => !/^#[0-9a-f]{6}$/i.test(v)), name).toEqual([]);
  });

  it('can be read as text on every surface', () => {
    expect(below(looks, 4.5, (c) => Object.fromEntries(['paper', 'sheet', 'menu', 'background', 'surface', 'surfaceScrolled', 'surfaceSearch', 'desk'].map((s) => [s, getContrastRatio(c.primary, c[s])])))).toEqual([]);
  });

  it('can be read under what stands on it, also under the mouse', () => {
    expect(below(looks, 4.5, (c) => ({ onAccent: getContrastRatio(c.onAccent, c.accent), hover: getContrastRatio(c.onAccent, c.accentHover), onPrimary: getContrastRatio(c.onPrimary, c.primary) }))).toEqual([]);
    expect(below(looks, 7, (c) => ({ container: getContrastRatio(c.onPrimaryContainer, c.primaryContainer) }))).toEqual([]);
  });

  it('can be read on the bar of a message', () => {
    // (Its colour as MUI's SnackbarContent works it out.)
    expect(below(looks, 4.5, (c) => ({ action: getContrastRatio(c.snackAction, emphasize(c.background, dark ? 0.98 : 0.8)) }))).toEqual([]);
  });

  // A button has its words or its symbol as well, which are easy to read (above), so 3:1 isn't needed. Amber itself has 1.8 on white.
  it('can be seen as a button, and that the mouse is on it', () => {
    expect(below(looks, 1.5, (c) => ({ paper: getContrastRatio(c.accent, c.paper) }))).toEqual([]);
    expect(below(looks, 1.1, (c) => ({ hover: getContrastRatio(c.accent, c.accentHover) }))).toEqual([]);
  });

  it('leaves the surfaces as light as they were when it tints them, and as they were when it does not', () => {
    const plain = colorsOf({ ...THEMES[theme], accent: 'amber' });
    const surfaces = ['paper', 'sheet', 'menu', 'background', 'surface', 'surfaceScrolled', 'surfaceSearch', 'desk', 'border'];
    const wrong = looks.flatMap(([name, c, tinted]) =>
      [...surfaces.map((s) => [s, c[s], plain[s]]), ...Object.keys(grey).map((s) => [`grey ${s}`, c.grey[s], plain.grey[s]])]
        .filter(([, now, was]) => (tinted ? Math.abs(toLch(now)[0] - toLch(was)[0]) > 0.01 : now !== was))
        .map(([s, now, was]) => `${name}: ${s} ${was} -> ${now}`),
    );
    expect(wrong).toEqual([]);
  });
});

describe('a tinted background', () => {
  it('has the hue of the accent, and none when the accent is a grey', () => {
    for (const mode of ['light', 'dark']) {
      const hue = (accent) => toLch(colorsOf({ mode, accent, tinted: true }).background);
      for (const accent of ['#2b6be4', '#ff0000', '#00ff00']) {
        const [, chroma, h] = hue(accent);
        expect(chroma, accent).toBeGreaterThan(0.008);
        expect(Math.abs(((h - toLch(accent)[2] + 540) % 360) - 180), accent).toBeLessThan(12); // (as near as 8 bits get to it)
      }
      for (const accent of ['grey', '#ffffff', '#000000']) expect(hue(accent)[1], accent).toBeLessThan(0.002);
    }
  });

  it('stays black where it is black', () => {
    const c = colorsOf({ mode: 'dark', accent: 'blue', black: true, tinted: true });
    expect([c.background, c.surface, c.desk]).toEqual(Array(3).fill('#000000'));
    expect(c.paper).not.toBe(colorsOf({ mode: 'dark', accent: 'blue', black: true }).paper);
  });
});

it('tells two colours that are almost the same from two that are only as light', () => {
  const { primaryContainer } = colorsOf({ mode: 'dark', accent: 'teal' });
  expect(alike(primaryContainer, '#1f4744')).toBe(true); // a teal note
  expect(alike(primaryContainer, '#5c2b29')).toBe(false); // a red one
  expect(alike('#dedede', '#e8e8e8')).toBe(true);
});

it('goes to OKLCH and back without a loss', () => {
  for (const hex of [...CUBE, ...GREYS, ...LOUD]) expect(fromLch(...toLch(hex))).toBe(hex);
});
