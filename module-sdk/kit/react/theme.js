// The app's look for MUI in a module's frame: the same theme as in the app (src/look.js), with the colours that the app tells.
import { createTheme } from '@mui/material/styles';
import { WRITING } from '../../../src/i18n/writing.js';
import { lookOf } from '../../../src/look.js';
import { language, t } from '../texts.js';
import { Covering } from './overlays.jsx';

/** told: the theme as the SDK has it (onTheme). */
export function themeOf({ mode, colors: c = {}, font, motion = {} }) {
  const look = lookOf({
    mode,
    reduced: motion.reduced,
    writing: WRITING[language()],
    words: { open: t('Open'), close: t('Close'), clear: t('Clear'), noOptions: t('No options') },
  });
  const both = (main, contrastText) => (main ? { main, ...(contrastText && { contrastText }) } : {});
  return createTheme(look, {
    palette: {
      primary: both(c.primary, c.onPrimary),
      accent: both(c.accent, c.onAccent),
      primaryContainer: both(c.primaryContainer, c.onPrimaryContainer),
      background: { default: c.background ?? look.palette.background.default, paper: c.paper ?? look.palette.background.paper },
      surface: { main: c.surface ?? look.palette.surface.main },
      text: { primary: c.text ?? look.palette.text.primary, secondary: c.textMuted ?? look.palette.text.secondary },
      divider: c.divider ?? look.palette.divider,
      error: both(c.error),
    },
    typography: { fontFamily: font ?? look.typography.fontFamily },
    components: {
      // (What is under the page, a note with a colour of its own say, shows through. Things that slide in from the side don't make it wider: said on <body>, as
      // MUI keeps the page still under a dialog there, and that counts only while <html> says nothing.)
      MuiCssBaseline: {
        styleOverrides: {
          html: { backgroundColor: 'transparent' },
          body: { backgroundColor: 'transparent', overflowX: 'clip', ...look.typography.body2 },
          // (With a mouse: bars as slim as those of the app, in the colours of the page.)
          '@media (hover: hover) and (pointer: fine)': { html: { scrollbarColor: `color-mix(in srgb, ${c.text ?? look.palette.text.primary} 32%, transparent) transparent` }, '*': { scrollbarWidth: 'thin' } },
        },
      },
      // (As in the plain half: MUI's own hints are too pale to read well.)
      MuiInputBase: { styleOverrides: { input: ({ theme }) => ({ '&::placeholder': { color: theme.palette.text.secondary, opacity: 1 } }) } },
      MuiBackdrop: { defaultProps: { slots: { transition: Covering } }, styleOverrides: { root: { variants: [{ props: { invisible: false }, style: { backgroundColor: 'rgba(0, 0, 0, 0.4)' } }] } } },
    },
  });
}
