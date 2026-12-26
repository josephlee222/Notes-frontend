import { describe, expect, it } from 'vitest';
import { emphasize, getContrastRatio } from '@mui/material/styles';
import { buildTheme } from './theme';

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
});
