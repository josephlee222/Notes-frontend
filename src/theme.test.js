import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { grey } from '@mui/material/colors';
import { emphasize, getContrastRatio } from '@mui/material/styles';
import { buildTheme } from './theme';

// What a see-through colour looks like on an opaque one.
const blend = (colour, behind) => {
  const [r, g, b, a = 1] = colour.match(/[\d.]+/g).map(Number);
  const under = behind.match(/\w\w/g).map((c) => parseInt(c, 16));
  return `rgb(${[r, g, b].map((v, i) => Math.round(v * a + under[i] * (1 - a))).join(', ')})`;
};

describe('theme', () => {
  // (The bar's colour as MUI's SnackbarContent works it out.)
  it.each([
    ['light', 0.8],
    ['dark', 0.98],
  ])('the button of a message can be read in %s mode', (mode, emphasis) => {
    const { palette, components } = buildTheme(mode);
    const { color } = components.MuiSnackbarContent.styleOverrides.action['& .MuiButton-root'];
    expect(getContrastRatio(color, emphasize(palette.background.default, emphasis))).toBeGreaterThan(4.5);
  });

  it.each(['light', 'dark'])('every colour of highlighted code can be read on a code block in %s mode', (mode) => {
    const block = mode === 'dark' ? grey[900] : grey[200]; // As in Markdown.jsx and editorStyles.js.
    const rules = [...fs.readFileSync(new URL('./components/highlight.css', import.meta.url), 'utf8').matchAll(/^(.*?) \{.*?color: (#\w{6})/gm)];
    const colours = rules.filter(([, selector]) => selector.includes('dark') === (mode === 'dark')).map(([, , colour]) => colour);
    expect(colours.length).toBeGreaterThan(6);
    for (const colour of colours) expect(getContrastRatio(colour, block), colour).toBeGreaterThan(4.5);
  });

  // Dialogs, sheets and menus are lighter than the page in the dark theme.
  it('grey and red text and the focus ring can be seen on every dark surface', () => {
    const { palette, components } = buildTheme('dark');
    const surfaces = [
      palette.background.default,
      palette.background.paper,
      components.MuiPaper.styleOverrides.root({ ownerState: { elevation: 24 } }).backgroundColor,
      components.MuiPopover.styleOverrides.paper.backgroundColor,
    ];
    expect(new Set(surfaces).size).toBe(4);
    const ring = components.MuiCssBaseline.styleOverrides[':root']['--focus'].match(/#\w+/)[0];
    for (const surface of surfaces) {
      expect(getContrastRatio(blend(palette.text.secondary, surface), surface)).toBeGreaterThan(4.5);
      expect(getContrastRatio(palette.error.main, surface)).toBeGreaterThan(4.5);
      expect(getContrastRatio(ring, surface)).toBeGreaterThan(3);
    }
  });
});
