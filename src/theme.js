import { createTheme } from '@mui/material/styles';
import { amber, grey } from '@mui/material/colors';

// Material 3 tonal model: bright amber is a fill (FAB, filled buttons); in light mode text, outlines,
// focus rings and selected tabs use a dark amber that passes WCAG contrast on light surfaces.
export const AMBER_FILL = amber[600]; // #FFB300
const AMBER_TEXT_LIGHT = '#8A5A00'; // 5.9:1 on white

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
    ...(reduced ? { transitions: { create: () => 'none' } } : {}),
    typography: {
      fontFamily: 'Roboto, "Noto Sans", system-ui, -apple-system, "Segoe UI", sans-serif',
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0.2 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: { backgroundColor: dark ? '#1c1c1c' : grey[100] },
          // Thin, rounded scrollbars that stay faint until you point at the area that scrolls.
          // Chrome, Edge and Safari use the ::-webkit-scrollbar rules; Firefox gets the standard
          // properties (Chrome ignores the webkit rules once those are set, so they're Firefox-only).
          '*::-webkit-scrollbar': { width: 12, height: 12, background: 'transparent' },
          '*::-webkit-scrollbar-track, *::-webkit-scrollbar-corner': { background: 'transparent' },
          '*::-webkit-scrollbar-thumb': {
            backgroundColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)',
            borderRadius: 8,
            border: '3px solid transparent',
            backgroundClip: 'padding-box',
            minHeight: 40,
          },
          '*:hover::-webkit-scrollbar-thumb': { backgroundColor: dark ? 'rgba(255,255,255,0.26)' : 'rgba(0,0,0,0.26)' },
          '*::-webkit-scrollbar-thumb:hover': { backgroundColor: dark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)' },
          '*::-webkit-scrollbar-thumb:active': { backgroundColor: dark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)' },
          '@supports (-moz-appearance: none)': {
            '*': { scrollbarWidth: 'thin', scrollbarColor: `${dark ? 'rgba(255,255,255,0.26)' : 'rgba(0,0,0,0.26)'} transparent` },
          },
          'input[type=search]::-webkit-search-cancel-button': { display: 'none', WebkitAppearance: 'none' },
        },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: 'default' },
        styleOverrides: {
          root: { backgroundColor: surface, color: dark ? '#fff' : 'rgba(0,0,0,0.87)', transition: 'background-color 200ms linear' },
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
      MuiSnackbarContent: { styleOverrides: { action: { '& .MuiButton-root': { color: amber[400] } } } },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { border: `1px solid ${dark ? grey[800] : grey[300]}`, borderRadius: 16 },
        },
      },
      // Full-screen dialogs on phones are square pages; floating ones keep the 28 px Material 3 corners.
      // Full-screen dialogs are pages, so they take the app background, not the raised dialog grey.
      MuiDialog: { styleOverrides: { paper: ({ ownerState, theme: t }) => ({ borderRadius: ownerState.fullScreen ? 0 : 28, ...(ownerState.fullScreen ? { backgroundColor: t.palette.background.default, backgroundImage: 'none' } : {}) }) } },
      MuiTooltip: { defaultProps: touch ? { disableHoverListener: true, disableFocusListener: true, enterTouchDelay: 500, leaveTouchDelay: 1200 } : {} },
      MuiTextField: { defaultProps: { variant: 'outlined' } },
      MuiListItemButton: { styleOverrides: { root: { borderRadius: 28 } } },
      MuiDrawer: { styleOverrides: { paper: { borderTopRightRadius: 16, borderBottomRightRadius: 16 } } },
      MuiChip: { styleOverrides: { root: { borderRadius: 8 } } },
    },
  });
}
