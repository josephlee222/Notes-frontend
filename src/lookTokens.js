// The look of the app as plain values: what the app tells the frames of modules (host.theme, see applyTheme in
// module-sdk/notes-sdk.js). The colours have the names of palette.js, so lookOf({ colors }) makes the same theme of them again.
import { emphasize } from '@mui/material/styles';
import { FONTS } from './fonts/list';

/** The colours of a MUI theme that look.js made. */
export function colorsIn(palette) {
  const p = palette;
  const snack = emphasize(p.background.default, p.mode === 'dark' ? 0.98 : 0.8); // (as MUI's SnackbarContent)
  return {
    primary: p.primary.main,
    primaryDark: p.primary.dark,
    primaryLight: p.primary.light,
    onPrimary: p.primary.contrastText,
    accent: p.accent.main,
    accentHover: p.accent.dark,
    onAccent: p.accent.contrastText,
    primaryContainer: p.primaryContainer.main,
    onPrimaryContainer: p.primaryContainer.contrastText,
    background: p.background.default,
    surface: p.surface.main,
    surfaceScrolled: p.surface.scrolled,
    surfaceSearch: p.surface.search,
    paper: p.background.paper,
    sheet: p.surface.sheet,
    menu: p.surface.menu,
    border: p.surface.border,
    text: p.text.primary,
    textMuted: p.text.secondary,
    divider: p.divider,
    hover: p.action.hover,
    error: p.error.main,
    snack,
    onSnack: p.getContrastText(snack),
    snackAction: p.snackbar.action,
  };
}

/** The id of a font that the app has files for. No frame can fetch those, so the SDK asks for that one (host.font in bridge.js). */
const ownFont = (families) => Object.keys(FONTS).find((id) => FONTS[id].own && families.startsWith(FONTS[id].family));

/** All of it. look: what was chosen, for a module that draws the other of light and dark too; textSize: 1 is normal. font: where it isn't that of the theme. */
export function tokensOf({ palette, typography, shape, look }, motion, font = typography.fontFamily) {
  const { size = 100, ...chosen } = look || {};
  return { mode: palette.mode, colors: colorsIn(palette), look: chosen, font, fontId: ownFont(font), textSize: size / 100, radius: shape.borderRadius, motion };
}
