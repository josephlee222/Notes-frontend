import { alpha, createTheme } from '@mui/material/styles';
import { amber, grey } from '@mui/material/colors';
import { language, LANGUAGES, t } from './i18n';
import { cssVars, DUR, EASE, TIMING } from './motion/tokens';

// Material 3 tonal model: bright amber is a fill (FAB, filled buttons); in light mode text, outlines,
// focus rings and selected tabs use a dark amber that passes WCAG contrast on light surfaces.
export const AMBER_FILL = amber[600]; // #FFB300
const AMBER_TEXT_LIGHT = '#8A5A00'; // 5.9:1 on white

// Roboto has no Japanese or Chinese characters: the language's own system fonts come next, so shared
// characters take the shapes its readers expect (system-ui alone may pick another language's font).
const own = () => LANGUAGES.find((l) => l.id === language());
const fontFamily = () => ['Roboto', '"Noto Sans"', own().fonts, 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'].filter(Boolean).join(', ');

export function buildTheme(mode, reduced = false) {
  const dark = mode === 'dark';
  const surface = dark ? grey[900] : grey[100];
  const fill = { backgroundColor: AMBER_FILL, color: '#1f1a00' };
  // On touch screens a tap counts as hover and focus, which left tooltips floating; long-press still shows them.
  const touch = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;
  return createTheme({
    palette: {
      mode,
      primary: dark
        ? { main: AMBER_FILL, dark: amber[800], light: amber[300], contrastText: '#1f1a00' }
        : { main: AMBER_TEXT_LIGHT, dark: '#6B4500', light: '#FFE082', contrastText: '#ffffff' },
      accent: { main: AMBER_FILL, contrastText: '#1f1a00' },
      primaryContainer: dark ? { main: '#4d3d10', contrastText: '#FFE082' } : { main: '#FFE082', contrastText: '#261900' },
      secondary: { main: grey[600] },
      background: dark ? { default: '#1c1c1c', paper: '#262626' } : { default: grey[100], paper: '#ffffff' },
      surface: { main: surface, scrolled: dark ? '#2a2a2a' : grey[200], search: dark ? '#2f2f2f' : '#e6e6e6' },
      grey,
    },
    shape: { borderRadius: 16 },
    // MUI's own transitions (Drawer, Menu, Dialog, Collapse, Snackbar, ripples) use the Material 3 tokens.
    transitions: {
      easing: { easeInOut: EASE.emphasized, easeOut: EASE.emphasizedDecelerate, easeIn: EASE.emphasizedAccelerate, sharp: EASE.standardAccelerate },
      duration: { shortest: DUR.short3, shorter: DUR.short4, short: DUR.medium1, standard: DUR.medium2, complex: DUR.medium3, enteringScreen: TIMING.drawer.enter, leavingScreen: TIMING.drawer.exit },
      ...(reduced ? { create: () => 'none' } : {}),
    },
    typography: {
      fontFamily: fontFamily(),
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0.2 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': cssVars,
          html: { backgroundColor: dark ? '#1c1c1c' : grey[100], ...own().css },
          ...(own().css && { '.ProseMirror, .markdown, .MuiCard-root, textarea': { textWrap: 'wrap', wordBreak: 'normal', textAutospace: 'no-autospace' } }),
          // Scrollbars: see overlayScrollbars.js (thin bars drawn over the content on computers).
          'input[type=search]::-webkit-search-cancel-button': { display: 'none', WebkitAppearance: 'none' },
        },
      },
      // Without spaces a title's last character or two often end up on a line of their own.
      MuiDialogTitle: { styleOverrides: { root: own().load ? { textWrap: 'balance' } : {} } },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: 'default' },
        styleOverrides: {
          root: { backgroundColor: surface, color: dark ? '#fff' : 'rgba(0,0,0,0.87)', transition: `background-color ${DUR.short4}ms linear` },
        },
      },
      // Android and Material ask for 48 px touch targets.
      MuiIconButton: {
        styleOverrides: { root: { minWidth: 48, minHeight: 48 }, sizeSmall: { minWidth: 40, minHeight: 40 } },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: ({ ownerState }) => ({
            borderRadius: 20,
            paddingInline: 20,
            minHeight: 40,
            ...(ownerState.variant === 'contained' && ownerState.color === 'primary' && !dark
              ? { ...fill, '&:hover': { backgroundColor: amber[700] } }
              : {}),
          }),
        },
      },
      MuiFab: {
        styleOverrides: {
          root: ({ ownerState }) => ({
            borderRadius: 16,
            boxShadow: '0 3px 8px rgba(0,0,0,.25)',
            ...(ownerState.color === 'primary' ? { ...fill, '&:hover': { backgroundColor: amber[700] } } : {}),
          }),
        },
      },
      // Timings per surface, from the motion tokens (reduced motion: instant).
      MuiDrawer: { defaultProps: { transitionDuration: reduced ? 0 : TIMING.drawer }, styleOverrides: { paper: { borderTopRightRadius: 16, borderBottomRightRadius: 16 } } },
      // Full-screen dialogs on phones are square pages with the app background; floating ones keep 28 px corners.
      MuiDialog: {
        defaultProps: { transitionDuration: reduced ? 0 : TIMING.dialog },
        styleOverrides: { paper: ({ ownerState, theme: t }) => ({ borderRadius: ownerState.fullScreen ? 0 : 28, ...(ownerState.fullScreen ? { backgroundColor: t.palette.background.default, backgroundImage: 'none' } : {}) }) },
      },
      MuiMenu: { defaultProps: { transitionDuration: reduced ? 0 : TIMING.menu } },
      MuiPopover: { defaultProps: { transitionDuration: reduced ? 0 : TIMING.menu } },
      MuiSnackbar: { defaultProps: { transitionDuration: reduced ? 0 : TIMING.snackbar } },
      MuiCollapse: { defaultProps: { timeout: reduced ? 0 : TIMING.fold } },
      MuiSkeleton: { defaultProps: { animation: reduced ? 'pulse' : 'wave' } },
      // The bar is dark in light mode and nearly white in dark mode. A long word breaks: the button must stay on the screen.
      MuiSnackbarContent: {
        styleOverrides: {
          root: { maxWidth: 560 },
          message: { overflowWrap: 'anywhere' },
          action: { '& .MuiButton-root': { color: dark ? AMBER_TEXT_LIGHT : amber[400] } },
        },
      },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { border: `1px solid ${dark ? grey[800] : grey[300]}`, borderRadius: 16 },
        },
      },
      MuiTooltip: { defaultProps: touch ? { disableHoverListener: true, disableFocusListener: true, enterTouchDelay: 500, leaveTouchDelay: 1200 } : {} },
      // The empty part is grey: in a pale tone of the bar's own colour an empty bar looked like a full one.
      MuiLinearProgress: { styleOverrides: { root: ({ theme: t }) => ({ backgroundColor: alpha(t.palette.text.primary, dark ? 0.16 : 0.1) }), bar: { borderRadius: 'inherit' } } },
      // MUI's own words. The theme is made again when the language changes.
      MuiAutocomplete: { defaultProps: { openText: t('Open'), closeText: t('Close'), clearText: t('Clear'), noOptionsText: t('No options') } },
      MuiAlert: { defaultProps: { closeText: t('Close') } },
      MuiTextField: { defaultProps: { variant: 'outlined' } },
      MuiListItemButton: { styleOverrides: { root: { borderRadius: 28 } } },
      MuiChip: { styleOverrides: { root: { borderRadius: 8 } } },
    },
  });
}
