import { createTheme } from '@mui/material/styles';
import { amber, grey } from '@mui/material/colors';

export function buildTheme(mode, reduced = false) {
  const dark = mode === 'dark';
  return createTheme({
    palette: {
      mode,
      primary: { main: amber[600], dark: amber[800], light: amber[300], contrastText: '#1f1a00' },
      secondary: { main: grey[600] },
      background: dark
        ? { default: '#1c1c1c', paper: '#262626' }
        : { default: grey[100], paper: '#ffffff' },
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
        styleOverrides: { html: { backgroundColor: dark ? '#1c1c1c' : grey[100] } },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: 'default' },
        styleOverrides: {
          root: { backgroundColor: dark ? grey[900] : grey[800], color: '#fff' },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { borderRadius: 20, paddingInline: 20 } },
      },
      MuiFab: { styleOverrides: { root: { borderRadius: 16, boxShadow: '0 3px 8px rgba(0,0,0,.25)' } } },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { border: `1px solid ${dark ? grey[800] : grey[300]}`, borderRadius: 16 },
        },
      },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 28 } } },
      MuiTextField: { defaultProps: { variant: 'outlined' } },
      MuiListItemButton: { styleOverrides: { root: { borderRadius: 28 } } },
      MuiDrawer: { styleOverrides: { paper: { borderTopRightRadius: 16, borderBottomRightRadius: 16 } } },
    },
  });
}
