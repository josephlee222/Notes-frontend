import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { notifyLocationChanged, transitionActive } from './motion';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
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
import Calendar from './pages/Calendar';
import Marketplace from './pages/Marketplace';
import NewNote from './pages/NewNote';
import Dashboard from './pages/Dashboard';
import SharedNote from './pages/SharedNote';
import { checkLocalReminders, refreshPush } from './push';
import { listNotes } from './notes';
import { useLocation, useNavigationType, useNavigate } from 'react-router-dom';
import { PaneContext } from './components/pane';
import ShortcutsDialog from './components/ShortcutsDialog';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import { createNote } from './notes';
import { sync } from './sync';
import { getDirtyNotes } from './db';

function EditorKeyed() {
  const { id } = useParams();
  return <Editor key={id} />;
}

function Shell({ themePref, setThemePref }) {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width:900px)');
  const split = !!user && wide && (loc.pathname === '/' || loc.pathname.startsWith('/note/'));
  const [help, setHelp] = useState(false);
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

  // Global keyboard shortcuts (ignored while typing in a field).
  useEffect(() => {
    if (!user) return;
    const onKey = async (e) => {
      const t = e.target;
      const typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      const mod = e.ctrlKey || e.metaKey;
      if ((mod && e.key.toLowerCase() === 'k' && !e.shiftKey) || (!typing && e.key === '/')) {
        e.preventDefault();
        navigate('/?search=1');
        window.dispatchEvent(new Event('notes:search'));
      } else if ((!typing && !mod && !e.altKey && e.key.toLowerCase() === 'n') || (e.altKey && e.code === 'KeyN')) {
        e.preventDefault();
        const n = await createNote();
        navigate(`/note/${n.id}`, { state: { isNew: true, note: n } });
      } else if (!typing && e.key === '?') {
        e.preventDefault();
        setHelp(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, navigate]);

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
          {split ? (
            <PaneContext.Provider value={true}>
              <Box sx={{ display: 'flex', height: '100dvh', overflow: 'hidden' }}>
                <Box id="list-pane" sx={{ width: { md: 380, lg: 420 }, flexShrink: 0, borderRight: 1, borderColor: 'divider', overflowY: 'auto', position: 'relative' }}>
                  <NotesList pane activeId={loc.pathname.startsWith('/note/') ? loc.pathname.slice(6) : null} />
                </Box>
                <Box sx={{ flex: 1, overflowY: 'auto', position: 'relative' }} id="editor-pane">
                  <Routes>
                    <Route path="/note/:id" element={<EditorKeyed />} />
                    <Route
                      path="*"
                      element={
                        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'text.secondary', gap: 1 }}>
                          <EditNoteRounded sx={{ fontSize: 72, color: 'primary.main' }} />
                          <Typography>Select a note, or press N to write a new one</Typography>
                          <Button color="inherit" size="small" onClick={() => setHelp(true)}>
                            Keyboard shortcuts
                          </Button>
                        </Box>
                      }
                    />
                  </Routes>
                </Box>
              </Box>
            </PaneContext.Provider>
          ) : (
          <Box key={loc.pathname} className={popAnim.current && loc.key !== 'default' ? 'anim-pop-enter' : undefined}>
          <Routes>
            <Route path="/" element={<NotesList />} />
            <Route path="/note/:id" element={<Editor />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/trash" element={<Trash />} />
            <Route path="/templates" element={<Templates />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/new" element={<NewNote />} />
            <Route path="/admin/dashboard" element={<Dashboard />} />
            <Route
              path="/settings"
              element={<Settings themePref={themePref} setThemePref={setThemePref} onLogout={requestLogout} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Box>
          )}
          <ShortcutsDialog open={help} onClose={() => setHelp(false)} />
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
    document.documentElement.dataset.theme = mode;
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
