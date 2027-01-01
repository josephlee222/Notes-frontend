// The look of the app that the preview plays: as the app is now, or the other of light and dark.
import { useMemo, useSyncExternalStore } from 'react';
import { onTheme, theme } from 'notes-sdk';
import { themeOf } from '../../../kit/react/theme.js';
import { lookOf } from '../../../../src/look.js';
import { WRITING } from '../../../../src/i18n/writing.js';

/** The tokens that the app sends its modules (themeTokens in src/modules/custom/bridge.js), from a theme of MUI. */
export const tokensOf = ({ palette: p, typography, shape }, motion) => ({
  mode: p.mode,
  colors: {
    primary: p.primary.main,
    onPrimary: p.primary.contrastText,
    accent: p.accent.main,
    onAccent: p.accent.contrastText,
    primaryContainer: p.primaryContainer.main,
    onPrimaryContainer: p.primaryContainer.contrastText,
    background: p.background.default,
    surface: p.surface.main,
    paper: p.background.paper,
    text: p.text.primary,
    textMuted: p.text.secondary,
    divider: p.divider,
    hover: p.action.hover,
    error: p.error.main,
  },
  font: typography.fontFamily,
  radius: shape.borderRadius,
  motion,
});

/** { tokens, look }: for the module, and for what is drawn around it. dark: null as the app, or true or false; lang: the language that is shown. */
export function useLook(dark, lang) {
  const told = useSyncExternalStore(onTheme, theme);
  const mode = dark == null ? told.mode : dark ? 'dark' : 'light';
  return useMemo(() => {
    // (Each language has its own fonts for the characters that it shares with others.)
    const own = lookOf({ mode, reduced: told.motion?.reduced, writing: WRITING[lang] });
    const tokens = mode === told.mode ? { ...told, font: own.typography.fontFamily } : tokensOf(own, told.motion);
    return { tokens, look: themeOf(tokens) };
  }, [told, mode, lang]);
}
