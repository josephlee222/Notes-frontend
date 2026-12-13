import { Activity, lazy, memo, startTransition, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { afterTransition, browserAnimatedLastPop, canAnimate, configureTransitions, DUR, EASE, notifyLocationChanged, SPLIT_QUERY, transitionActive } from './motion';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import {
  Backdrop,
  Button,
  CircularProgress,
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
import NavMenu from './components/NavMenu';
import Login from './pages/Login';
import NotesList from './pages/NotesList';
import NavRail, { DOCK_QUERY, PANEL_WIDTH, RAIL_WIDTH } from './components/NavRail';
import { useLabelsPanel } from './components/labelsPanel';
import NotFound from './pages/NotFound';
import NewNote from './pages/NewNote';
import { lazyPage } from './lazyPage';
// Loaded on first use, and fetched ahead while the app is idle (see Shell).
// The note page (with the Markdown renderer and the note dialogs) is the first page fetched once the
// list is up, and straight away when the app opens on a note.
const Editor = lazyPage(() => import('./pages/Editor'));
if (location.pathname.startsWith('/note/')) Editor.preload().catch(() => {});
const AdminHub = lazyPage(() => import('./pages/AdminHub'));
const Settings = lazyPage(() => import('./pages/Settings'));
const Trash = lazyPage(() => import('./pages/Trash'));
const Templates = lazyPage(() => import('./pages/Templates'));
const Calendar = lazyPage(() => import('./pages/Calendar'));
const Tasks = lazyPage(() => import('./pages/Tasks'));
const Graph = lazyPage(() => import('./pages/Graph'));
const LAZY_PAGES = [Editor, Tasks, Calendar, Settings, Trash, Templates, Graph];
const PublicNotebook = lazy(() => import('./pages/PublicNotebook'));
const SharedNote = lazy(() => import('./pages/SharedNote'));
const OAuthConsent = lazy(() => import('./pages/OAuthConsent'));
// WYSIWYG editor test page (phase 1); plain lazy, so it isn't preloaded or kept offline.
const EditorLab = lazy(() => import('./pages/EditorLab'));
import { checkLocalReminders, refreshPush } from './push';
import { pullLabelPrefs } from './labels';
import { listNotes } from './notes';
import { NotesPausedContext } from './hooks';
import { useLocation, useNavigationType, useNavigate } from 'react-router-dom';
import { PaneContext } from './components/pane';
import { ScrollHost } from './components/Page';
import ShortcutsDialog from './components/ShortcutsDialog';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import { createNote } from './notes';
import { subscribeSync, sync } from './sync';
import { migrateFolders } from './notes';
import { getDirtyNotes } from './db';
import { claimDevice } from './session';
import { exportNotes } from './backup';
import { useLatest } from './useLatest';

// With the navigation rail, pages scroll inside their own body; on phones the window scrolls.
const MaybeScrollHost = ({ on, children }) => (on ? <ScrollHost>{children}</ScrollHost> : children);

function EditorKeyed() {
  const { id } = useParams();
  return <Editor key={id} />;
}

// Where the notes list is while it is hidden: the list it was showing last (home until it has shown).
const HOME = { pathname: '/', search: '', hash: '', state: null, key: 'default' };

/**
 * The notes list, kept alive while another page is on screen (a note on phones, Settings, Tasks ...),
 * so coming back to it is one cheap reveal instead of building every card again, and the same list
 * becomes the narrow left pane when a note opens beside it. Hidden, it sits in an <Activity>: React
 * runs none of its effects and renders its updates only when idle, and it keeps reading the location
 * it last showed, so it doesn't redraw itself as another view in the background.
 */
// The list itself, re-rendered only when what it shows changes, not on every render of the shell
// (each one would make React walk the whole hidden list for context changes).
const ListBody = memo(function ListBody({ rail, location, split, activeId }) {
  return (
    <MaybeScrollHost on={rail}>
      <Routes location={location}>
        <Route path="*" element={<NotesList pane={split} activeId={activeId} />} />
      </Routes>
    </MaybeScrollHost>
  );
});

function ListLayer({ shown, split, rail, location, activeId, pop }) {
  const ref = useRef(null);
  // Hidden, the list first only stops showing (display: none on this box). It is put to sleep (its
  // effects let go, see <Activity>) once the page transition has finished and the browser is idle, so
  // opening a note doesn't wait for every card's clean-up, and a quick trip back finds it awake.
  const [asleep, setAsleep] = useState(false);
  if (shown && asleep) setAsleep(false);
  // Hidden but awake, it doesn't redraw for changes to the notes either (see useNotes); showing it
  // again re-renders it with the latest ones, as its location changes.
  const paused = useRef(!shown);
  useLayoutEffect(() => {
    paused.current = !shown;
  }, [shown]);
  useEffect(() => {
    if (shown) return undefined;
    let idleId = 0;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    const cancelIdle = window.cancelIdleCallback || clearTimeout;
    const stop = afterTransition(() => {
      idleId = idle(() => startTransition(() => setAsleep(true)), { timeout: 2000 });
    });
    return () => {
      stop();
      cancelIdle(idleId);
    };
  }, [shown]);
  // Shown again by a history step the browser didn't animate (reduced motion aside): the same small
  // enter animation other pages get when they mount (anim-pop-enter in motion.css).
  useLayoutEffect(() => {
    if (shown && pop && canAnimate()) {
      ref.current?.animate([{ opacity: 0, transform: 'translateX(-30px)' }, { opacity: 1, transform: 'none' }], { duration: DUR.medium1, easing: EASE.emphasizedDecelerate });
    }
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const width = split ? { width: { xs: 360, lg: 420 }, flexShrink: 0, borderRight: 1, borderColor: 'divider', position: 'relative' } : { flex: 1, minWidth: 0 };
  return (
    <Box
      ref={ref}
      id={!shown ? undefined : split ? 'list-pane' : rail ? 'page-scroll' : undefined}
      sx={{ ...(shown ? null : { display: 'none' }), ...(rail ? { ...width, height: '100%', overflow: 'hidden' } : null) }}
    >
      <NotesPausedContext.Provider value={paused}>
        <Activity mode={shown || !asleep ? 'visible' : 'hidden'}>
          <ListBody rail={rail} location={location} split={split} activeId={activeId} />
        </Activity>
      </NotesPausedContext.Provider>
    </Box>
  );
}

function Shell({ themePref, setThemePref }) {
  const { user, logout, signingOut } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  // Material 3 window classes: a navigation rail from 600 px, list and editor side by side from 840 px.
  const medium = useMediaQuery('(min-width:600px)');
  const wide = useMediaQuery(SPLIT_QUERY);
  const coarse = useMediaQuery('(pointer: coarse)');
  const publicPage = loc.pathname.startsWith('/s/') || loc.pathname.startsWith('/u/');
  // An AI app's OAuth consent page: sign in first if needed, then show only the consent screen.
  const oauthPage = loc.pathname === '/oauth/authorize';
  const rail = !!user && medium && !publicPage && !oauthPage;
  // The docked Labels panel (computers) takes its width from the page, beside the rail.
  const dock = useMediaQuery(DOCK_QUERY);
  const labelsDocked = useLabelsPanel();
  const leftEdge = rail ? RAIL_WIDTH + (dock && labelsDocked ? PANEL_WIDTH : 0) : 0;
  // With no note open, the list fills the screen as a grid; opening a note brings in the editor beside a narrower list.
  const split = !!user && wide && loc.pathname.startsWith('/note/');
  // The notes list stays mounted (see ListLayer): shown on its own page and beside an open note.
  const onList = loc.pathname === '/';
  const listShown = onList || split;
  const [listLoc, setListLoc] = useState(() => (listShown ? loc : HOME));
  if (listShown && listLoc !== loc) setListLoc(loc);
  const [help, setHelp] = useState(false);
  const navType = useNavigationType();
  // Pages reached with the system back button get a simple enter animation.
  const popAnim = navType === 'POP' && !transitionActive() && !browserAnimatedLastPop();
  // Back and forward through history pick their transition from how each path is laid out.
  useEffect(() => configureTransitions({ isSplit: (path) => !!user && wide && path.startsWith('/note/') }), [user, wide]);
  // Lazy pages are fetched ahead while the app is idle, so a transition to them never captures a blank page.
  const signedIn = !!user;
  const isAdmin = !!user?.is_admin;
  useEffect(() => {
    if (!signedIn) return;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
    // One page per idle moment, most used first, so start-up work isn't delayed.
    const pages = isAdmin ? [...LAZY_PAGES, AdminHub] : LAZY_PAGES;
    let i = 0;
    let cancelled = false;
    const next = () => {
      if (cancelled || i >= pages.length) return;
      pages[i++].preload().catch(() => {}).finally(() => idle(next));
    };
    idle(next);
    return () => {
      cancelled = true;
    };
  }, [signedIn, isAdmin]);
  useLayoutEffect(() => {
    notifyLocationChanged(navType === 'POP');
  }, [loc.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [drawer, setDrawer] = useState(false);
  const [msg, setMsg] = useState(null);
  const [confirmLogout, setConfirmLogout] = useState(0);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  // Sync when the app opens, comes back online, regains focus, and every minute.
  // Keyed on the account, not the user object: refreshing the profile (Settings does) must not
  // restart syncing or send the push subscription again.
  const uid = user?.id;
  useEffect(() => {
    if (!uid) return;
    // Make sure the notes on this device are this account's before showing or syncing them.
    claimDevice(uid).then(() => sync(), () => sync());
    let lastStatus = null;
    const unsubSync = subscribeSync((st) => {
      if (st.status === 'synced' && lastStatus !== 'synced') migrateFolders().catch(() => {});
      lastStatus = st.status;
    });
    migrateFolders().catch(() => {});
    const onFocus = () => document.visibilityState === 'visible' && sync();
    window.addEventListener('online', sync);
    document.addEventListener('visibilitychange', onFocus);
    const iv = setInterval(sync, 60000);
    refreshPush(uid).catch(() => {});
    pullLabelPrefs();
    const remind = () => listNotes().then(checkLocalReminders).catch(() => {});
    remind();
    const iv2 = setInterval(remind, 30000);
    return () => {
      unsubSync();
      clearInterval(iv2);
      window.removeEventListener('online', sync);
      document.removeEventListener('visibilitychange', onFocus);
      clearInterval(iv);
    };
  }, [uid]);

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
  const logoutRef = useLatest(requestLogout);

  const shell = useMemo(
    () => ({ openDrawer: () => setDrawer(true), toast: (m, action) => setMsg({ text: m, action, key: Date.now() }), rail, logout: () => logoutRef.current() }),
    [rail, logoutRef],
  );

  return (
    <ShellContext.Provider value={shell}>
      {oauthPage ? (
        user ? <Suspense fallback={null}><OAuthConsent /></Suspense> : <Login reason="Sign in to connect an AI app to your notes." />
      ) : publicPage ? (
        <Routes>
          <Route path="/s/:shareId" element={<Suspense fallback={null}><SharedNote /></Suspense>} />
          <Route path="/u/:username/:slug?/:noteId?" element={<Suspense fallback={null}><PublicNotebook /></Suspense>} />
        </Routes>
      ) : !user ? (
        <Login />
      ) : (
        <>
          {rail && <NavRail onMenu={() => setDrawer(true)} menuOpen={drawer} />}
          {/* Moves over when the Labels panel docks; NavRail animates that with a view transition. */}
          <Box id="app-main" sx={{ ml: `${leftEdge}px` }}>
            <PaneContext.Provider value={split}>
              {/* With the rail, the list (or the list and the editor side by side) fills the window height and
                  each page scrolls in its own body (see Page.jsx); on phones the window scrolls. */}
              <Box sx={rail ? { display: 'flex', height: 'var(--app-h)', overflow: 'hidden' } : undefined}>
                <ListLayer shown={listShown} split={split} rail={rail} location={listShown ? loc : listLoc} activeId={split ? loc.pathname.slice(6) : null} pop={popAnim && loc.key !== 'default'} />
                {split ? (
                  <Box sx={{ flex: 1, minWidth: 0, overflow: 'hidden', position: 'relative', viewTransitionName: 'detail' }} id="editor-pane">
                    <ScrollHost>
                      <Routes>
                        <Route path="/note/:id" element={<EditorKeyed />} />
                        <Route
                          path="*"
                          element={
                            <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'text.secondary', gap: 1 }}>
                              <EditNoteRounded sx={{ fontSize: 72, color: 'primary.main' }} />
                              <Typography>{coarse ? 'Select a note, or tap + to write a new one' : 'Select a note, or press N to write a new one'}</Typography>
                              {!coarse && (
                                <Button color="inherit" size="small" onClick={() => setHelp(true)}>
                                  Keyboard shortcuts
                                </Button>
                              )}
                            </Box>
                          }
                        />
                      </Routes>
                    </ScrollHost>
                  </Box>
                ) : (
                  !onList && (
                    <Box
                      key={loc.pathname}
                      id={rail ? 'page-scroll' : undefined}
                      className={popAnim && loc.key !== 'default' ? 'anim-pop-enter' : undefined}
                      sx={rail ? { flex: 1, minWidth: 0, height: '100%', overflow: 'hidden' } : undefined}
                    >
                      <MaybeScrollHost on={rail}>
                        <Routes>
                          <Route path="/note/:id" element={<Editor />} />
                          <Route path="/admin" element={<AdminHub />} />
                          <Route path="/trash" element={<Trash />} />
                          <Route path="/templates" element={<Templates />} />
                          <Route path="/calendar" element={<Calendar />} />
                          <Route path="/tasks" element={<Tasks />} />
                          <Route path="/graph" element={<Graph />} />
                          <Route path="/marketplace" element={<Navigate to="/templates?tab=browse" replace />} />
                          <Route path="/new" element={<NewNote />} />
                          <Route path="/lab/editor" element={<Suspense fallback={null}><EditorLab /></Suspense>} />
                          <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />
                          <Route
                            path="/settings"
                            element={<Settings themePref={themePref} setThemePref={setThemePref} onLogout={requestLogout} />}
                          />
                          {['reminders', 'archive', 'shared'].map((v) => (
                            <Route key={v} path={`/${v}`} element={<Navigate to={`/?view=${v}`} replace />} />
                          ))}
                          <Route path="/login" element={<Navigate to="/" replace />} />
                          <Route path="/signup" element={<Navigate to="/" replace />} />
                          <Route path="*" element={<NotFound />} />
                        </Routes>
                      </MaybeScrollHost>
                    </Box>
                  )
                )}
              </Box>
            </PaneContext.Provider>
          </Box>
          <ShortcutsDialog open={help} onClose={() => setHelp(false)} />
          <NavMenu open={drawer} onClose={() => setDrawer(false)} rail={rail} />
        </>
      )}
      <Snackbar
        key={msg?.key}
        open={!!msg}
        // On wide screens with a note open, messages about the note show under the editor, not the list.
        anchorOrigin={split ? { vertical: 'bottom', horizontal: 'right' } : undefined}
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
            color="inherit"
            onClick={() => exportNotes().catch(() => setMsg({ text: 'Export failed', key: Date.now() }))}
          >
            Export first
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
      <Backdrop open={signingOut} unmountOnExit sx={{ zIndex: (t) => t.zIndex.modal + 1, flexDirection: 'column', gap: 2, color: 'common.white' }}>
        <CircularProgress color="inherit" size={32} />
        <Typography>Signing out…</Typography>
      </Backdrop>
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
    // The Android status bar blends into the surface-coloured top bar.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#212121' : '#f5f5f5');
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
