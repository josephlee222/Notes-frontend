import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { notifyLocationChanged, transitionActive } from './motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Button,
  CssBaseline,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Snackbar,
  ThemeProvider,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { buildTheme } from './theme';
import { AuthProvider, useAuth } from './AuthContext';
import { ShellContext } from './components/shell';
import NavDrawer from './components/NavDrawer';
import Login from './pages/Login';
import NotesList from './pages/NotesList';
import Editor from './pages/Editor';
import Admin from './pages/Admin';
import Settings from './pages/Settings';
import Trash from './pages/Trash';
import Templates from './pages/Templates';
import NewNote from './pages/NewNote';
import Dashboard from './pages/Dashboard';
import SharedNote from './pages/SharedNote';
import { checkLocalReminders, refreshPush } from './push';
import { listNotes } from './notes';
import { useLocation, useNavigationType } from 'react-router-dom';
import { sync } from './sync';
import { getDirtyNotes } from './db';

function Shell({ themePref, setThemePref }) {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const navType = useNavigationType();
  const popAnim = useRef(false);
  // Pages reached with the system back button get a simple enter animation.
  popAnim.current = navType === 'POP' && !transitionActive();
  useLayoutEffect(() => {
    notifyLocationChanged();
  }, [loc.key]);
  const [drawer, setDrawer] = useState(false);
  const [msg, setMsg] = useState(null);
  const [confirmLogout, setConfirmLogout] = useState(0);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  // Sync when the app opens, comes back online, regains focus, and every minute.
  useEffect(() => {
    if (!user) return;
    sync();
    const onFocus = () => document.visibilityState === 'visible' && sync();
    window.addEventListener('online', sync);
    document.addEventListener('visibilitychange', onFocus);
    const iv = setInterval(sync, 60000);
    refreshPush().catch(() => {});
    const remind = () => listNotes().then(checkLocalReminders).catch(() => {});
    remind();
    const iv2 = setInterval(remind, 30000);
    return () => {
      clearInterval(iv2);
      window.removeEventListener('online', sync);
      document.removeEventListener('visibilitychange', onFocus);
      clearInterval(iv);
    };
  }, [user]);

  const requestLogout = async (force) => {
    if (force === true) return logout();
    await sync();
    const dirty = await getDirtyNotes();
    if (dirty.length) setConfirmLogout(dirty.length);
    else logout();
  };

  const shell = useMemo(
    () => ({ openDrawer: () => setDrawer(true), toast: (m, action) => setMsg({ text: m, action, key: Date.now() }) }),
    [],
  );

  return (
    <ShellContext.Provider value={shell}>
      {loc.pathname.startsWith('/s/') ? (
        <Routes>
          <Route path="/s/:shareId" element={<SharedNote />} />
        </Routes>
      ) : !user ? (
        <Login />
      ) : (
        <>
          <Box key={loc.pathname} className={popAnim.current && loc.key !== 'default' ? 'anim-pop-enter' : undefined}>
          <Routes>
            <Route path="/" element={<NotesList />} />
            <Route path="/note/:id" element={<Editor />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/trash" element={<Trash />} />
            <Route path="/templates" element={<Templates />} />
            <Route path="/new" element={<NewNote />} />
            <Route path="/admin/dashboard" element={<Dashboard />} />
            <Route
              path="/settings"
              element={<Settings themePref={themePref} setThemePref={setThemePref} onLogout={requestLogout} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Box>
          <NavDrawer open={drawer} onClose={() => setDrawer(false)} onLogout={requestLogout} />
        </>
      )}
      <Snackbar
        key={msg?.key}
        open={!!msg}
        autoHideDuration={msg?.action ? 5000 : 3500}
        onClose={(_, reason) => reason !== 'clickaway' && setMsg(null)}
        message={msg?.text}
        action={
          msg?.action && (
            <Button
              color="primary"
              onClick={() => {
                msg.action.onClick();
                setMsg(null);
              }}
            >
              {msg.action.label}
            </Button>
          )
        }
        sx={{ bottom: { xs: 96 } }}
      />
      <Snackbar
        open={needRefresh}
        message="A new version is available"
        action={
          <Button color="primary" onClick={() => updateServiceWorker(true)}>
            Reload
          </Button>
        }
      />
      <Dialog open={!!confirmLogout} onClose={() => setConfirmLogout(0)}>
        <DialogTitle>Sign out with unsynced notes?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            {confirmLogout} note{confirmLogout > 1 ? 's have' : ' has'} not been synced to the cloud yet. Signing out now will
            delete {confirmLogout > 1 ? 'them' : 'it'} from this device.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirmLogout(0)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              setConfirmLogout(0);
              logout();
            }}
          >
            Sign out anyway
          </Button>
        </DialogActions>
      </Dialog>
    </ShellContext.Provider>
  );
}

export default function App() {
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [themePref, setThemePrefState] = useState(() => localStorage.getItem('notes.theme') || 'system');
  const setThemePref = (v) => {
    localStorage.setItem('notes.theme', v);
    setThemePrefState(v);
  };
  const mode = themePref === 'system' ? (prefersDark ? 'dark' : 'light') : themePref;
  const theme = useMemo(() => buildTheme(mode, reduced), [mode, reduced]);

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#212121' : '#424242');
  }, [mode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <BrowserRouter>
          <Shell themePref={themePref} setThemePref={setThemePref} />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
