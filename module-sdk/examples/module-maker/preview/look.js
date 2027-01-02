// The look of the app that the preview and the canvas play: as the app is now, or the other of light and dark.
import { useMemo, useSyncExternalStore } from 'react';
import { language } from 'notes-kit/react';
import { onTheme, theme } from 'notes-sdk';
import { themeOf } from '../../../kit/react/theme.js';
import { familiesOf, FONTS } from '../../../../src/fonts/list.js';
import { WRITING } from '../../../../src/i18n/writing.js';
import { lookOf } from '../../../../src/look.js';
import { tokensOf } from '../../../../src/lookTokens.js';

/** What the app would tell a module, from what it tells the maker. mode: 'light' or 'dark'; lang: the language that is shown. */
export function tokensIn(told, mode, lang = language()) {
  // (Each language has its own fonts for the characters that it shares with others.)
  const id = Object.keys(FONTS).find((one) => familiesOf(one, language()) === told?.font);
  const font = id ? familiesOf(id, lang) : told?.font;
  const own = tokensOf(lookOf({ ...told?.look, mode, font, size: (told?.textSize ?? 1) * 100, writing: WRITING[lang] }), told?.motion);
  return mode === told?.mode ? { ...own, ...told, colors: { ...own.colors, ...told.colors }, font: own.font } : own;
}

/** What the app told last. */
export const useTold = () => useSyncExternalStore(onTheme, theme);

/** { tokens, look }: for the module, and for what is drawn around it. dark: null as the app, or true or false; lang: the language that is shown. */
export function useLook(dark, lang) {
  const told = useTold();
  const mode = dark == null ? told.mode : dark ? 'dark' : 'light';
  return useMemo(() => {
    const tokens = tokensIn(told, mode, lang);
    return { tokens, look: themeOf(tokens) };
  }, [told, mode, lang]);
}
