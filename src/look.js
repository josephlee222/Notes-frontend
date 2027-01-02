// How the app looks, as a MUI theme: theme.js makes the app's own of it, and module-sdk/kit/react/theme.js the one of the modules
// that use MUI, so the two always look the same. Nothing in here may need the rest of the app.
import { alpha, createTheme } from '@mui/material/styles';
import { grey } from '@mui/material/colors';
import { cssVars, DUR, EASE, TIMING } from './motion/tokens';
import { colorsOf } from './palette';
import { aroundMenus } from './rightClick';

// MUI's widths of the two small kinds of dialog, and wider where the browser's text is set larger.
const DIALOG_WIDTH = { xs: 'max(444px, 27.75rem)', sm: 'max(600px, 37.5rem)' };

// Roboto has no Japanese or Chinese characters: the language's own system fonts come next, so shared
// characters take the shapes its readers expect (system-ui alone may pick another language's font).
const fontFamily = (own) => ['Roboto', '"Noto Sans"', own, 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'].filter(Boolean).join(', ');

// Windows' contrast themes replace every colour and drop shadows, and what is chosen was shown with a background only.
const CHOSEN = ':is(.Mui-selected, [aria-current="page"], [aria-selected="true"], [aria-pressed="true"], [role="radio"][aria-checked="true"])';
const forcedColors = {
  '@media (forced-colors: active)': {
    // (First, as a weekday that is chosen is a filled chip too.)
    ':is([role="search"], .MuiFab-root, .MuiButton-contained, .MuiChip-filled):not(.Mui-focusVisible)': { outline: '1px solid !important', outlineOffset: '-1px' },
    [CHOSEN]: { outline: '2px solid Highlight !important', outlineOffset: '-2px !important' },
    [`${CHOSEN}:is(:focus-visible, .Mui-focusVisible)`]: { outline: '4px double Highlight !important' },
    // Dots say something with their colour, so they keep it, with a line around them that shows on any background.
    '.own-colour': { forcedColorAdjust: 'none', outline: '1px solid CanvasText' },
    // The bar of how much is used or done.
    '.MuiLinearProgress-root': { border: '1px solid' },
    '.MuiLinearProgress-bar': { forcedColorAdjust: 'none', backgroundColor: 'Highlight' },
    '.MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { forcedColorAdjust: 'none', backgroundColor: 'Highlight' },
    // Where only a shade or a shadow showed the edge.
    '.MuiPaper-elevation:not(.MuiPaper-elevation0)': { border: '1px solid' },
  },
};

/** A colour for --focus, the ring around what the keyboard is on (see focusVisible below, and focusRing.js for --focus-off). */
export const focus = (colour) => `var(--focus-off, ${colour})`;

/**
 * mode: 'light' or 'dark'; reduced: whether the person prefers less motion; writing: how the language is written ({ fonts, css },
 * i18n/writing.js), nothing for English; words: MUI's own, { open, close, clear, noOptions }.
 *
 * What people choose (appearance.js): accent, a name or a hex code; tinted; black; font, the whole list of families (fonts/list.js);
 * size, the text size in percent, which is only passed on (theme.look). colors: single colours by the names of palette.js, where
 * they are known already (a module is told those of the app).
 */
export function lookOf({ mode, reduced = false, writing = {}, words = {}, accent = 'amber', tinted = false, black = false, font, size = 100, colors }) {
  const dark = mode === 'dark';
  const c = { ...colorsOf({ mode, accent, tinted, black }), ...colors };
  const fill = { backgroundColor: c.accent, color: c.onAccent };
  // On touch screens a tap counts as hover and focus, which left tooltips floating; long-press still shows them.
  const touch = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;
  return createTheme({
    look: { accent, tinted, black, size },
    palette: {
      mode,
      // Material 3's tonal model: a bright accent is a fill (FAB, filled buttons); text, outlines, focus rings and selected tabs
      // use a tone of it that can be read on every surface.
      primary: { main: c.primary, dark: c.primaryDark, light: c.primaryLight, contrastText: c.onPrimary },
      accent: { main: c.accent, dark: c.accentHover, contrastText: c.onAccent },
      primaryContainer: { main: c.primaryContainer, contrastText: c.onPrimaryContainer },
      secondary: { main: grey[600] },
      background: { default: c.background, paper: c.paper },
      surface: { main: c.surface, scrolled: c.surfaceScrolled, search: c.surfaceSearch, sheet: c.sheet, menu: c.menu, border: c.border, desk: c.desk },
      snackbar: { action: c.snackAction },
      grey: c.grey,
      // To be readable on the lighter dialogs and menus too: a button that is off, and "Delete".
      ...(dark && { action: { disabled: 'rgba(255, 255, 255, 0.38)' }, error: { main: '#ff7961' } }),
    },
    shape: { borderRadius: 16 },
    // The ring around what the keyboard is on (MUI draws it inside where it would be cut off). Something that its colour
    // doesn't show on sets --focus.
    focusVisible: { outlineColor: 'var(--focus)', outlineOffset: 'var(--focus-offset, 2px)' },
    // MUI's own transitions (Drawer, Menu, Dialog, Collapse, Snackbar, ripples) use the Material 3 tokens.
    transitions: {
      easing: { easeInOut: EASE.emphasized, easeOut: EASE.emphasizedDecelerate, easeIn: EASE.emphasizedAccelerate, sharp: EASE.standardAccelerate },
      duration: { shortest: DUR.short3, shorter: DUR.short4, short: DUR.medium1, standard: DUR.medium2, complex: DUR.medium3, enteringScreen: TIMING.drawer.enter, leavingScreen: TIMING.drawer.exit },
      ...(reduced ? { create: () => 'none' } : {}),
    },
    typography: {
      fontFamily: font || fontFamily(writing.fonts),
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0.2 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          // (colorScheme: what the browser draws itself is light or dark as the app is: scrollbars, the controls of a recording, the calendar of a date field.)
          ':root': { ...cssVars, '--focus': focus(c.primary), colorScheme: mode },
          ':root[data-pointer]': { '--focus-off': 'transparent' },
          // The same ring on what isn't MUI's. (:where: any style of its own wins.)
          ':where(a, button, summary, [role=button], [role=checkbox]):where(:focus-visible)': { outline: '2px solid var(--focus)', outlineOffset: 'var(--focus-offset, 2px)' },
          // (Strict: no line of Japanese starts with ー or a small ょ. Always, as notes can be in Japanese in any language of the app.)
          html: { backgroundColor: c.background, lineBreak: 'strict', ...writing.css },
          ...(writing.css && { '.ProseMirror, .markdown, .MuiCard-root, textarea': { textWrap: 'wrap', wordBreak: 'normal', textAutospace: 'no-autospace' } }),
          ...forcedColors,
          // Bars fade when something scrolls under them, but not while the whole page gets other colours (paint.js): they would come after it.
          ':root[data-painting] :is(.MuiAppBar-root, header)': { transition: 'none !important' },
          // Scrollbars: see overlayScrollbars.js (thin bars drawn over the content on computers).
          // An iPhone zooms in on a field with smaller text, and stays there.
          // (--field-min: for what lies over the text of such a field, or takes its place, see noteText.js.)
          '@supports (-webkit-touch-callout: none)': { ':root': { '--field-min': '16px' }, 'input, textarea, select': { fontSize: 'max(16px, 1em) !important' } },
          'input[type=search]::-webkit-search-cancel-button': { display: 'none', WebkitAppearance: 'none' },
        },
      },
      // A page's own heading says that it is the h1. Whatever is below it is one level down, however large its letters.
      MuiTypography: { defaultProps: { variantMapping: { h4: 'h2', h5: 'h2', h6: 'h2', subtitle1: 'h2', subtitle2: 'h2' } } },
      // (A <button> has a font of its own in every browser.)
      MuiButtonBase: { styleOverrides: { root: { fontFamily: 'inherit', fontVariantLigatures: 'inherit' } } },
      // Text fields show with their border where one is.
      MuiInputBase: { styleOverrides: { root: { '&.Mui-focused': { outline: 'none', boxShadow: 'none' } }, input: { '&:placeholder-shown': { textOverflow: 'ellipsis' } } } },
      // Between its children, not as margins on them: a second line starts where the first does.
      MuiStack: { defaultProps: { useFlexGap: true } },
      MuiPaper: {
        styleOverrides: { root: ({ ownerState }) => (dark ? { backgroundImage: 'none', ...(ownerState.elevation > 0 && { backgroundColor: c.sheet }) } : {}) },
      },
      // Without spaces a title's last character or two often end up on a line of their own.
      MuiDialogTitle: { styleOverrides: { root: writing.css ? { textWrap: 'balance' } : {} } },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: 'default' },
        styleOverrides: {
          root: { backgroundColor: c.surface, color: dark ? '#fff' : 'rgba(0,0,0,0.87)', transition: `background-color ${DUR.short4}ms linear` },
        },
      },
      // Android and Material ask for 48 px touch targets.
      MuiIconButton: {
        styleOverrides: { root: { minWidth: 48, minHeight: 48, '--focus-offset': '-2px' }, sizeSmall: { minWidth: 40, minHeight: 40 } },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: ({ ownerState }) => ({
            borderRadius: 20,
            paddingInline: 20,
            minHeight: 40,
            ...(ownerState.variant === 'contained' && ownerState.color === 'primary'
              ? { ...fill, '&:hover': { backgroundColor: c.accentHover } }
              : {}),
          }),
        },
      },
      MuiFab: {
        styleOverrides: {
          root: ({ ownerState }) => ({
            borderRadius: 16,
            boxShadow: '0 3px 8px rgba(0,0,0,.25)',
            ...(ownerState.color === 'primary' ? { ...fill, '&:hover': { backgroundColor: c.accentHover } } : {}),
          }),
        },
      },
      // Timings per surface, from the motion tokens (reduced motion: instant).
      MuiDrawer: { defaultProps: { transitionDuration: reduced ? 0 : TIMING.drawer }, styleOverrides: { paper: { borderTopRightRadius: 16, borderBottomRightRadius: 16 } } },
      // Full-screen dialogs on phones are square pages with the app background; floating ones keep 28 px corners.
      MuiDialog: {
        defaultProps: { transitionDuration: reduced ? 0 : TIMING.dialog },
        styleOverrides: { paper: ({ ownerState, theme: t }) => ({ borderRadius: ownerState.fullScreen ? 0 : 28, ...(!ownerState.fullScreen && DIALOG_WIDTH[ownerState.maxWidth] && { maxWidth: DIALOG_WIDTH[ownerState.maxWidth] }), ...(ownerState.fullScreen ? { backgroundColor: t.palette.background.default } : {}) }) },
      },
      MuiMenu: { defaultProps: { transitionDuration: reduced ? 0 : TIMING.menu } },
      MuiPopover: { defaultProps: { transitionDuration: reduced ? 0 : TIMING.menu, ...aroundMenus }, styleOverrides: { paper: dark ? { backgroundColor: c.menu } : {} } },
      MuiSnackbar: { defaultProps: { transitionDuration: reduced ? 0 : TIMING.snackbar } },
      MuiCollapse: { defaultProps: { timeout: reduced ? 0 : TIMING.fold } },
      MuiSkeleton: { defaultProps: { animation: reduced ? 'pulse' : 'wave' } },
      // The bar is dark in light mode and nearly white in dark mode. A long word breaks: the button must stay on the screen.
      MuiSnackbarContent: {
        styleOverrides: {
          root: { maxWidth: 560, '--focus': focus(c.snackAction) },
          message: { overflowWrap: 'anywhere' },
          action: { '& .MuiButton-root': { color: c.snackAction } },
        },
      },
      // MUI's grey is just too pale to read, and so is the main colour of the chosen one on a pale tone of itself.
      MuiToggleButton: {
        styleOverrides: { root: ({ ownerState, theme: t }) => (dark ? {} : { color: t.palette.text.secondary, ...(ownerState.color === 'primary' && { '&.Mui-selected': { color: t.palette.primary.dark } }) }) },
      },
      MuiCheckbox: { styleOverrides: { root: { '&.Mui-focusVisible svg:first-of-type': { borderRadius: 4 } } } },
      // Icons follow the browser's text size, and so does the room for them.
      MuiListItemIcon: { styleOverrides: { root: { minWidth: '2.25rem' } } },
      MuiMenuItem: { styleOverrides: { root: { whiteSpace: 'normal', '& .MuiListItemIcon-root': { minWidth: '2.25rem' } } } },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { border: `1px solid ${c.border}`, borderRadius: 16 },
        },
      },
      MuiTooltip: { defaultProps: touch ? { disableHoverListener: true, disableFocusListener: true, enterTouchDelay: 500, leaveTouchDelay: 1200 } : {} },
      // The empty part is grey: in a pale tone of the bar's own colour an empty bar looked like a full one.
      MuiLinearProgress: { styleOverrides: { root: ({ theme: t }) => ({ backgroundColor: alpha(t.palette.text.primary, dark ? 0.16 : 0.1) }), bar: { borderRadius: 'inherit' } } },
      MuiAutocomplete: { styleOverrides: { paper: dark ? { backgroundColor: c.menu } : {} }, defaultProps: { openText: words.open, closeText: words.close, clearText: words.clear, noOptionsText: words.noOptions } },
      MuiAlert: { defaultProps: { closeText: words.close } },
      MuiTextField: { defaultProps: { variant: 'outlined' } },
      // The line under a field that is off says why.
      MuiFormHelperText: { styleOverrides: { root: ({ theme: t }) => ({ '&.Mui-disabled': { color: t.palette.text.secondary } }) } },
      MuiListItemButton: { styleOverrides: { root: { borderRadius: 28 } } },
      // Heights in rem: they hold text, which follows the browser's text size. Rows of chips scroll and cut off what is
      // outside, so the ring goes inside.
      MuiChip: { styleOverrides: { root: { borderRadius: 8, height: '2rem', '--focus-offset': '-2px' }, sizeSmall: { height: '1.5rem' } } },
    },
  });
}
