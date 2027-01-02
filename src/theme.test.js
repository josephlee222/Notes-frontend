import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { emphasize, getContrastRatio } from '@mui/material/styles';
import { NOTE_COLORS } from './notes';
import { ACCENTS, alike } from './palette';
import { buildTheme } from './theme';

vi.mock('./sync', () => ({}));

// What a see-through colour looks like on an opaque one.
const blend = (colour, behind) => {
  const [r, g, b, a = 1] = colour.match(/[\d.]+/g).map(Number);
  const under = behind.match(/\w\w/g).map((c) => parseInt(c, 16));
  return `rgb(${[r, g, b].map((v, i) => Math.round(v * a + under[i] * (1 - a))).join(', ')})`;
};

// Every accent to choose from, and some that people could type in: the two ends, a pale and a dark one, and the loudest.
const TYPED = ['#ffffff', '#000000', '#ffff00', '#0a1a5c', '#ff00ff', '#795548'];
const looksOf = (mode, black = false) => [...Object.keys(ACCENTS), ...TYPED].flatMap((accent) => [false, true].map((tinted) => [`${accent}${tinted ? ', tinted' : ''}`, buildTheme(mode, false, { accent, tinted, black })]));
const LOOKS = { light: looksOf('light'), dark: looksOf('dark'), black: looksOf('dark', true) };
const THEMES = Object.keys(LOOKS);
const DARK = ['dark', 'black'];

const contrast = (name, colour, behind, least) => expect(getContrastRatio(colour, behind), `${name}: ${colour} on ${behind}`).toBeGreaterThanOrEqual(least);

describe('theme', () => {
  // (The bar's colour as MUI's SnackbarContent works it out.)
  it.each(THEMES)('the button of a message can be read in the %s theme', (theme) => {
    for (const [name, { palette, components }] of LOOKS[theme]) {
      const { color } = components.MuiSnackbarContent.styleOverrides.action['& .MuiButton-root'];
      contrast(name, color, emphasize(palette.background.default, theme === 'light' ? 0.8 : 0.98), 4.5);
    }
  });

  it.each(THEMES)('every colour of highlighted code can be read on a code block in the %s theme', (theme) => {
    const dark = theme !== 'light';
    const rules = [...fs.readFileSync(new URL('./components/highlight.css', import.meta.url), 'utf8').matchAll(/^(.*?) \{.*?color: (#\w{6})/gm)];
    const colours = rules.filter(([, selector]) => selector.includes('dark') === dark).map(([, , colour]) => colour);
    expect(colours.length).toBeGreaterThan(6);
    for (const [name, { palette }] of LOOKS[theme]) for (const colour of colours) contrast(name, colour, palette.grey[dark ? 900 : 200], 4.5); // (as in Markdown.jsx and editorStyles.js)
  });

  // Dialogs, sheets and menus are lighter than the page in the dark theme.
  it.each(DARK)('grey and red text and the focus ring can be seen on every surface of the %s theme', (theme) => {
    for (const [name, { palette, components }] of LOOKS[theme]) {
      const surfaces = [
        palette.background.default,
        palette.background.paper,
        components.MuiPaper.styleOverrides.root({ ownerState: { elevation: 24 } }).backgroundColor,
        components.MuiPopover.styleOverrides.paper.backgroundColor,
      ];
      expect(new Set(surfaces).size, name).toBe(4);
      const ring = components.MuiCssBaseline.styleOverrides[':root']['--focus'].match(/#\w+/)[0];
      for (const surface of surfaces) {
        contrast(name, blend(palette.text.secondary, surface), surface, 4.5);
        contrast(name, palette.error.main, surface, 4.5);
        contrast(name, ring, surface, 3);
      }
    }
  });

  it.each(THEMES)('text in the accent colour can be read on every surface and every note colour in the %s theme', (theme) => {
    for (const [name, { palette }] of LOOKS[theme]) {
      const { primary, background, surface } = palette;
      const notes = Object.values(NOTE_COLORS).map((c) => c[palette.mode]);
      for (const behind of [background.default, background.paper, surface.main, surface.scrolled, surface.search, surface.sheet, surface.menu]) {
        contrast(name, primary.main, behind, 4.5);
        contrast(name, primary.dark, behind, 4.5);
      }
      for (const behind of notes) {
        contrast(name, primary.main, behind, 4.5);
        contrast(name, theme === 'light' ? primary.dark : primary.light, behind, 4.5); // links
      }
    }
  });

  it('amber needs no edge around its box on a note of any colour (ReminderBar.jsx)', () => {
    for (const mode of ['light', 'dark']) for (const c of Object.values(NOTE_COLORS)) expect(alike(buildTheme(mode).palette.primaryContainer.main, c[mode])).toBe(false);
  });

  it.each(THEMES)('what stands on the accent colour can be read in the %s theme', (theme) => {
    for (const [name, { palette }] of LOOKS[theme]) {
      const { primary, accent, primaryContainer } = palette;
      for (const { main, dark = main, contrastText } of [primary, accent, primaryContainer]) {
        contrast(name, contrastText, main, 4.5);
        contrast(name, contrastText, dark, 4.5); // under the mouse
      }
    }
  });
});
