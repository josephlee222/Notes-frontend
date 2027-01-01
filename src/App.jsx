import { memo, startTransition, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { afterTransition, browserAnimatedLastPop, canAnimate, configureTransitions, DUR, EASE, notifyLocationChanged, SPLIT_QUERY, transitionActive } from './motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Backdrop,
  Button,
  CircularProgress,
  CssBaseline,
  Snackbar,
  ThemeProvider,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { buildTheme } from './theme';
import { sentences, t, tn } from './i18n';
import { shorten } from './format';
import { AuthProvider, useAuth } from './AuthContext';
import { loadImageViewer, loadMakeFile, loadPdfViewer, ShellContext } from './components/shell';
import { stayed } from './components/stayed';
import NavMenu from './components/NavMenu';
import NotesList from './pages/NotesList';
import NavRail, { DOCK_QUERY, PANEL_WIDTH } from './components/NavRail';
import { useLabelsPanel } from './components/labelsPanel';
import NotFound from './pages/NotFound';
import NewNote from './pages/NewNote';
import { lazyPage } from './lazyPage';
import { lazyPart } from './lazyPart';
import { lazyDialog } from './lazyDialog';
import { nameManifest } from './manifestTheme';
import ErrorBoundary, { PageBoundary, Trouble } from './components/ErrorBoundary';
import { MODULE_ROUTES } from './modules';
import { ModuleRoute } from './modules/ModuleRoute';
import { moduleOn } from './modules/state';
import { warmModules } from './modules/warm';
// Loaded on first use, and fetched ahead while the app is idle (see Shell).
// The note page (with the Markdown renderer and the note dialogs) is the first page fetched once the
// list is up, and straight away when the app opens on a note.
const Editor = lazyPage(() => import('./pages/Editor'));
if (location.pathname.startsWith('/note/')) Editor.preload().catch(() => {});
const AdminHub = lazyPage(() => import('./pages/AdminHub'));
const Settings = lazyPage(() => import('./pages/Settings'));
const Trash = lazyPage(() => import('./pages/Trash'));
const StoragePage = lazyPage(() => import('./pages/storage/StoragePage'));
// Pages of custom modules (installed by an admin, shown in a sandboxed frame). Not preloaded: most people have none.
const CustomModulePage = lazyPage(() => import('./modules/custom/CustomModulePage'));
// Pages fetched ahead while the app is idle, most used first: core pages plus every module page
// (src/modules/), ordered by `preload`.
const LAZY_PAGES = [
  { Page: Editor, preload: 10 },
  { Page: Settings, preload: 40 },
  { Page: Trash, preload: 50 },
  { Page: StoragePage, preload: 80 },
  ...MODULE_ROUTES.filter((r) => r.Page),
].sort((a, b) => a.preload - b.preload);
const PublicNotebook = lazyPart(() => import('./pages/PublicNotebook'));
const SharedNote = lazyPart(() => import('./pages/SharedNote'));
const OAuthConsent = lazyPart(() => import('./pages/OAuthConsent'));
// WYSIWYG editor test page (phase 1); not a lazyPage, so it isn't preloaded or kept offline.
const EditorLab = lazyPart(() => import('./pages/EditorLab'));
const ShortcutsDialog = lazyDialog(() => import('./components/ShortcutsDialog'));
const WaitingFiles = lazyDialog(() => import('./uploads/WaitingFiles'));
const MakeFile = lazyDialog(loadMakeFile);
const PdfViewer = lazyDialog(loadPdfViewer);
const ImageViewer = lazyDialog(loadImageViewer);
import { checkLocalReminders, keepPush } from './push';
import { sendLabelChanges, syncLabelPrefs } from './labels';
import { useLabelAddress } from './labelNow';
import SearchBack from './components/SearchBack';
import { allNotes, FROM_TRASH, updateNotes } from './notes';
import { NotesPausedContext, pausedFlag } from './hooks';
import { useLocation, useNavigationType, useNavigate } from 'react-router-dom';
import { PaneContext } from './components/pane';
import { ScrollHost } from './components/Page';
import { onWrittenInTrash, subscribeSync, sync } from './sync';
import { migrateFolders } from './notes';
import { getDirtyNotes } from './db';
import { claimDevice } from './session';
import Toast from './components/Toast';
import { aboveBar, besideRail } from './components/edges';
import UnsentNotesDialog from './components/UnsentNotesDialog';
import { appUpdate, reloadAsked } from './appUpdate';
import { Login } from './signIn';
import { drafted, restoreDrafts, saveNow } from './unsaved';
import { countFiles, SHOW_FILES, useFileCount } from './uploads/store';
import { useLatest } from './useLatest';
import { modalOpen } from './backstack';
import { isComposing, letterOf } from './keys';
import { followPage } from './motion/focus';
import { PAGE_TITLE } from './usePageTitle';
import { useNewNote } from './components/navItems';
import SkipLink from './components/SkipLink';
import { TroubleSign } from './components/SyncIndicator';
import ConnectionNews from './components/ConnectionNews';

// With the navigation rail, pages scroll inside their own body; on phones the window scrolls. A page to `keep` isn't
// built anew when that changes: turning a phone would start a module's frame again, and lose what is open in it or in a note.
const MaybeScrollHost = ({ on, keep, children }) => (on || keep ? <ScrollHost on={on}>{children}</ScrollHost> : children);

// Where the notes list is while it is hidden: the list it was showing last (home until it has shown).
const HOME = { pathname: '/', search: '', hash: '', state: null, key: 'default' };

/**
 * The notes list, kept alive while a note is open over it (phones and tablets), so closing the note
 * is one cheap reveal instead of building every card again. Hidden, it keeps reading the location it
 * last showed, so it doesn't redraw itself as another view in the background.
 */
// The list itself, re-rendered only when what it shows changes, not on every render of the shell
// (each one would make React walk the whole hidden list for context changes).
const ListBody = memo(function ListBody({ rail, location, split, activeId }) {
  return (
    <MaybeScrollHost on={rail}>
      <PageBoundary resetKey={location.search} home={false}>
        <Routes location={location}>
          <Route path="*" element={<NotesList pane={split} activeId={activeId} />} />
        </Routes>
      </PageBoundary>
    </MaybeScrollHost>
  );
});

// Hidden, the list keeps its layout but isn't drawn (content-visibility: hidden), so showing it again
// is close to free: no style or layout work for the cards (display: none would throw that away). An
// inline style, as a new style rule would make WebKit restyle the whole page the first time.
const HIDDEN = typeof CSS !== 'undefined' && CSS.supports?.('content-visibility', 'hidden') ? { contentVisibility: 'hidden' } : { display: 'none' };
// Behind other pages it is let go soon anyway (see `gone`), so it needn't keep its layout.
const GONE = { display: 'none' };
// With the rail it lies over the page's place rather than beside it, at the size it has when shown.
const HIDDEN_RAIL = { ...HIDDEN, position: 'absolute', inset: 0, pointerEvents: 'none' };

function ListLayer({ shown, keep, split, rail, location, activeId, pop }) {
  const ref = useRef(null);
  // Behind any other page than a note, the list is let go once the page transition has finished and
  // the browser is idle: a fresh list (which shows its first screenful first) is quicker to show
  // again later than to keep every card, and no clean-up delays the new page.
  const [gone, setGone] = useState(false);
  if (shown && gone) setGone(false);
  // Hidden, it doesn't redraw for changes to the notes or to scrolling (see useNotes, useScrolled and
  // useHideOnScroll); showing it again re-renders it with the latest notes, as its location changes.
  const [paused] = useState(() => pausedFlag(!shown));
  useLayoutEffect(() => {
    paused.set(!shown);
  }, [shown, paused]);
  useEffect(() => {
    if (shown || keep) return undefined;
    let idleId = 0;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    const cancelIdle = window.cancelIdleCallback || clearTimeout;
    const stop = afterTransition(() => {
      idleId = idle(() => startTransition(() => setGone(true)), { timeout: 2000 });
    });
    return () => {
      stop();
      cancelIdle(idleId);
    };
  }, [shown, keep]);
  // Shown again by a history step the browser didn't animate (reduced motion aside): the same small
  // enter animation other pages get when they mount (anim-pop-enter in motion.css).
  useLayoutEffect(() => {
    if (shown && pop && canAnimate()) {
      ref.current?.animate([{ opacity: 0, transform: 'translateX(-30px)' }, { opacity: 1, transform: 'none' }], { duration: DUR.medium1, easing: EASE.emphasizedDecelerate });
    }
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const width = split ? { width: { xs: 360, lg: 420 }, flexShrink: 0, borderRight: 1, borderColor: 'divider', position: 'relative', '--edge-r': '0px' } : { flex: 1, minWidth: 0 };
  return (
    <Box
      ref={ref}
      id={!shown ? undefined : split ? 'list-pane' : rail ? 'page-scroll' : undefined}
      // The page's main area while it is alone on the screen. Beside a note, that is the note.
      role={!shown ? undefined : split ? 'region' : 'main'}
      aria-label={shown && split ? t('Notes') : undefined}
      aria-labelledby={shown && !split ? PAGE_TITLE : undefined}
      sx={rail ? { ...width, height: '100%', overflow: 'hidden' } : undefined}
      style={shown ? undefined : !keep ? GONE : rail ? HIDDEN_RAIL : HIDDEN}
    >
      <NotesPausedContext.Provider value={paused}>
        {!gone && <ListBody rail={rail} location={location} split={split} activeId={activeId} />}
      </NotesPausedContext.Provider>
    </Box>
  );
}

function Shell({ themePref, setThemePref }) {
  const { user, updateUser, logout, signingOut } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  useLabelAddress();
  // Material 3 window classes: a navigation rail from 600 px, list and editor side by side from 840 px.
  const medium = useMediaQuery('(min-width:600px)');
  const wide = useMediaQuery(SPLIT_QUERY);
  const publicPage = loc.pathname.startsWith('/s/') || loc.pathname.startsWith('/u/');
  // An AI app's OAuth consent page: sign in first if needed, then show only the consent screen.
  const oauthPage = loc.pathname === '/oauth/authorize';
  const rail = !!user && medium && !publicPage && !oauthPage;
  // The docked Labels panel (computers) takes its width from the page, beside the rail.
  const dock = useMediaQuery(DOCK_QUERY);
  const labelsDocked = useLabelsPanel();
  const leftEdge = rail && (dock && labelsDocked ? { ml: `calc(var(--rail-w) + ${PANEL_WIDTH}px)`, '--edge-l': '0px' } : { ml: 'var(--rail-w)', '--edge-l': '0px' });
  const taken = rail ? 80 + (dock && labelsDocked ? PANEL_WIDTH : 0) : 0; // (without what a camera takes beside the rail)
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
  useEffect(() => configureTransitions({ isSplit: (path) => !!user && wide && path.startsWith('/note/'), beforeLeaving: saveNow }), [user, wide]);
  // Lazy pages are fetched ahead while the app is idle, so a transition to them never captures a blank page.
  const signedIn = !!user;
  const isAdmin = !!user?.is_admin;
  const userRef = useLatest(user);
  // Changes when a module is switched, so a page turned on is fetched ahead too (already fetched ones return at once).
  const modulesKey = (user?.modules || []).filter((m) => m.enabled).map((m) => m.id).join();
  useEffect(() => {
    if (!signedIn) return;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
    // One page per idle moment, most used first, so start-up work isn't delayed.
    // Pages of modules that are off aren't fetched until they are turned on.
    const pages = [...LAZY_PAGES.filter((p) => moduleOn(userRef.current, p.module)).map((p) => p.Page), ...(isAdmin ? [AdminHub] : [])];
    let i = 0;
    let cancelled = false;
    let stopWarm = null;
    const next = () => {
      if (cancelled) return;
      // Then the files of every module that is on (libraries, styles and fonts too), for offline use.
      if (i >= pages.length) stopWarm = warmModules((id) => moduleOn(userRef.current, id));
      else pages[i++].preload().catch(() => {}).finally(() => idle(next));
    };
    idle(next);
    return () => {
      cancelled = true;
      stopWarm?.();
    };
  }, [signedIn, isAdmin, modulesKey, userRef]);
  useLayoutEffect(() => {
    notifyLocationChanged(navType === 'POP');
  }, [loc.key]); // eslint-disable-line react-hooks/exhaustive-deps
  // The keyboard and screen readers go along to the new page (motion/focus.js). Another label or view is one too.
  const query = new URLSearchParams(loc.search);
  const place = onList ? `/?${query.get('tag') || query.get('view') || ''}` : loc.pathname;
  const placeWas = useRef(place);
  useEffect(() => {
    const from = placeWas.current;
    placeWas.current = place;
    return from === place ? undefined : followPage(from);
  }, [place]);
  const [drawer, setDrawer] = useState(false);
  const [msg, setMsg] = useState(null);
  const [confirmLogout, setConfirmLogout] = useState(null); // { notes, files } that aren't on the server
  const [showFiles, setShowFiles] = useState(false);
  const [making, setMaking] = useState(null); // { kind, noteId, on }: a recording or drawing for a note (MakeFile.jsx)
  const [pdf, setPdf] = useState({ open: false }); // { url, name, open }: the PDF that is being read
  const [picture, setPicture] = useState({ open: false }); // { from, open }: the picture that is being looked at
  const [path, setPath] = useState(loc.pathname);
  if (path !== loc.pathname) {
    setPath(loc.pathname);
    setPdf({ ...pdf, open: false });
    setPicture({ ...picture, open: false });
    if (making?.on && path === `/note/${making.noteId}`) setMaking({ ...making, on: false }); // its note was left
  }
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW(appUpdate);

  // Sync when the app opens, comes back online, regains focus, and every minute.
  // Keyed on the account, not the user object: refreshing the profile (Settings does) must not
  // restart syncing.
  const uid = user?.id;
  const [claimedFor, setClaimed] = useState(null); // the account that what is on this device belongs to
  useEffect(() => {
    if (!uid) return;
    // Make sure the notes on this device are this account's before showing or syncing them.
    const claimed = claimDevice(uid);
    claimed.then(restoreDrafts).then(() => sync(), () => sync());
    claimed.then(countFiles).then(() => setClaimed(uid), () => {});
    claimed.then(syncLabelPrefs, syncLabelPrefs);
    // Ask the browser not to clear the notes when the device runs low on space. (Firefox asks the person: not there.)
    if (navigator.storage?.persist && !/firefox/i.test(navigator.userAgent)) navigator.storage.persist().catch(() => {});
    let lastStatus = null;
    const unsubSync = subscribeSync((st) => {
      if (st.status === 'synced' && lastStatus !== 'synced') {
        migrateFolders().catch(() => {});
        sendLabelChanges();
      }
      lastStatus = st.status;
    });
    const unsubTrash = onWrittenInTrash((notes) => {
      const list = notes.filter((n) => window.location.pathname !== `/note/${n.id}`); // (an open one says so itself)
      if (!list.length) return;
      const [{ title, encrypted }] = list;
      setMsg({
        text:
          list.length > 1
            ? t('You wrote in {n} notes that are in Trash', { n: list.length })
            : t('You wrote in "{title}", but that note is in Trash', { title: encrypted ? t('Locked note') : shorten(title, 40) || t('Untitled') }),
        action: { label: t('Restore'), onClick: () => updateNotes(list.map((n) => n.id), FROM_TRASH), stays: 10000 },
        key: Date.now(),
      });
    });
    migrateFolders().catch(() => {});
    // Coming back syncs. Leaving stores and sends what was just typed: the page may not get another chance.
    const onFocus = async () => {
      if (document.visibilityState === 'visible') {
        sync();
        syncLabelPrefs();
        return;
      }
      await saveNow();
      if ((await getDirtyNotes()).length) sync();
    };
    window.addEventListener('online', sync);
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', onFocus);
    const iv = setInterval(sync, 60000);
    return () => {
      unsubSync();
      unsubTrash();
      window.removeEventListener('online', sync);
      window.removeEventListener('pagehide', saveNow);
      document.removeEventListener('visibilitychange', onFocus);
      clearInterval(iv);
      setMaking(null); // not for whoever signs in next
    };
  }, [uid]);

  // Files that aren't in their note yet (added offline, or the app was closed): what sends them is loaded when there are some.
  const filesWait = useFileCount() > 0 && claimedFor === uid;
  useEffect(() => {
    if (!uid || !filesWait) return;
    import('./uploads/queue').then((q) => q.resumeUploads((text, action) => setMsg({ text, action, key: Date.now() })), () => {});
  }, [uid, filesWait]);
  useEffect(() => {
    const show = () => setShowFiles(true);
    window.addEventListener(SHOW_FILES, show);
    return () => window.removeEventListener(SHOW_FILES, show);
  }, []);

  // Reminders, while the module is on: this device's push subscription, and the app's own check while it is open.
  const remindersOn = moduleOn(user, 'reminders');
  const navigateRef = useLatest(navigate);
  useEffect(() => {
    if (!uid || !remindersOn) return;
    const remind = () => allNotes().then(checkLocalReminders).catch(() => {});
    remind();
    const iv = setInterval(remind, 30000);
    // And at once when the server had something new: it may have gone on with a reminder that hasn't rung here.
    const unsubSync = subscribeSync((s) => s.status === 'synced' && remind());
    const stop = keepPush(uid, () =>
      setMsg({
        text: t('Reminder notifications stopped working on this device. Turn them on again in Settings.'),
        action: { label: t('Settings'), onClick: () => navigateRef.current('/settings') },
        key: Date.now(),
      }),
    );
    return () => {
      clearInterval(iv);
      unsubSync();
      stop();
    };
  }, [uid, remindersOn, navigateRef]);
  // What the service worker asks of an open window (public/push-sw.js): to open the note of a notification that was tapped,
  // without loading the app anew; to snooze or finish its reminder when that can't be done on the server; or to look what
  // the server made of it.
  useEffect(() => {
    if (!uid || !navigator.serviceWorker) return undefined;
    const onMessage = (e) => {
      const { type, url } = e.data || {};
      const answer = (what) => e.ports[0]?.postMessage(what);
      if (type === 'open') {
        answer('ok');
        const to = new URL(url, window.location.href);
        const here = window.location;
        if (to.pathname + to.search !== here.pathname + here.search) navigate(to.pathname + to.search, { replace: to.pathname === here.pathname });
      } else if (type === 'reminder' && remindersOn) {
        import('./reminderActions').then((r) => r.pressed(e.data)).then(answer, () => answer(false));
      } else if (type === 'reminder-changed') sync();
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [uid, remindersOn, navigate]);

  // Global keyboard shortcuts (ignored while typing in a field, and while a menu or dialog has the keyboard).
  const newNote = useLatest(useNewNote());
  useEffect(() => {
    if (!user) return;
    const onKey = (e) => {
      if (e.defaultPrevented || isComposing(e) || modalOpen()) return;
      const t = e.target;
      const typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      const mod = e.ctrlKey || e.metaKey;
      if ((mod && letterOf(e) === 'k' && !e.shiftKey) || (!typing && e.key === '/')) {
        e.preventDefault();
        navigate('/?search=1');
        window.dispatchEvent(new Event('notes:search'));
      } else if ((!typing && !mod && !e.altKey && letterOf(e) === 'n') || (e.altKey && e.code === 'KeyN')) {
        e.preventDefault();
        newNote.current();
      } else if (!typing && e.key === '?') {
        e.preventDefault();
        setHelp(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, navigate, newNote]);

  // Whoever signs in next begins at their notes, not at the page that was left (someone's settings, or a note of theirs).
  const signOut = async () => {
    await logout();
    navigate('/', { replace: true });
  };
  const requestLogout = async (force) => {
    if (force === true) return signOut();
    await saveNow();
    await sync();
    // Not on the server, or not even stored on this device because that failed.
    const notes = new Set([...(await getDirtyNotes()).map((n) => n.id), ...drafted()]).size;
    const files = await countFiles();
    if (notes || files) setConfirmLogout({ notes, files });
    else signOut();
  };
  const logoutRef = useLatest(requestLogout);

  const shell = useMemo(
    () => ({
      openDrawer: () => setDrawer(true),
      trouble: <TroubleSign />, // for every bar (from here, so that their pages needn't bring it)
      toast: (m, action, shown) => setMsg({ text: m, action, shown, key: Date.now() }),
      makeFile: (noteId, kind) => setMaking({ kind, noteId, on: true }),
      openPdf: (url, name) => setPdf({ url, name, open: true }),
      // (What was in a locked note isn't to be seen any more once that closes.)
      closeViews: () => [setPdf, setPicture].forEach((set) => set((v) => (v.open ? { ...v, open: false } : v))),
      openPicture: (from) => stayed(from, ImageViewer.preload()).then((yes) => yes && setPicture({ from, open: true })),
      rail,
      taken, // what the rail and the docked Labels panel take from the page's width
      logout: () => logoutRef.current(),
    }),
    [rail, taken, logoutRef],
  );

  // An admin answered something that this person asked for.
  const answers = user?.asked?.filter((a) => a.state !== 'waiting' && !a.seen).map((a) => a.ask).join();
  const teller = useLatest({ user, updateUser, toast: shell.toast, navigate });
  useEffect(() => {
    if (answers) import('./modules/askedNews').then((m) => m.tellNews(() => teller.current), () => {});
  }, [answers, teller]);

  return (
    <ShellContext.Provider value={shell}>
      {oauthPage ? (
        user ? <PageBoundary><Suspense fallback={null}><OAuthConsent /></Suspense></PageBoundary> : <Suspense fallback={null}><Login reason={t('Sign in to connect an AI app to your notes.')} /></Suspense>
      ) : publicPage ? (
        <PageBoundary resetKey={loc.pathname} home={!!user}>
        <Routes>
          <Route path="/s/:shareId" element={<Suspense fallback={null}><SharedNote /></Suspense>} />
          <Route path="/u/:username/:slug?/:noteId?" element={<Suspense fallback={null}><PublicNotebook /></Suspense>} />
        </Routes>
        </PageBoundary>
      ) : !user ? (
        <PageBoundary home={false}><Suspense fallback={null}><Login /></Suspense></PageBoundary>
      ) : (
        <>
          <SkipLink>{onList ? t('Skip to notes') : loc.pathname.startsWith('/note/') ? t('Skip to note') : t('Skip to the page')}</SkipLink>
          <ConnectionNews />
          <SearchBack beside={split} />
          {rail && <NavRail onMenu={() => setDrawer(true)} menuOpen={drawer} />}
          {/* Moves over when the Labels panel docks; NavRail animates that with a view transition. */}
          <Box id="app-main" sx={leftEdge || undefined}>
            <PaneContext.Provider value={split}>
              {/* With the rail, the list (or the list and the editor side by side) fills the window height and
                  each page scrolls in its own body (see Page.jsx); on phones the window scrolls. */}
              <Box sx={rail ? { display: 'flex', height: 'var(--app-h)', overflow: 'hidden', position: 'relative' } : undefined}>
                {/* The narrow pane beside a note and the full grid are separate lists: re-laying one list from
                    four columns to one costs more than building the other's first screenful. */}
                <ListLayer key={split ? 'pane' : 'grid'} shown={listShown} keep={loc.pathname.startsWith('/note/')} split={split} rail={rail} location={listShown ? loc : listLoc} activeId={split ? loc.pathname.slice(6) : null} pop={popAnim && loc.key !== 'default'} />
                {/* One place for both: turning a tablet, or making a window wider, brings the list in beside an open
                    note without building the note anew (its place, its undo steps and an open panel would go). */}
                {!onList && (
                  <Box
                    key={loc.pathname}
                    role="main"
                    aria-labelledby={PAGE_TITLE}
                    id={split ? 'editor-pane' : rail ? 'page-scroll' : undefined}
                    className={!split && popAnim && loc.key !== 'default' ? 'anim-pop-enter' : undefined}
                    sx={rail ? { flex: 1, minWidth: 0, height: '100%', overflow: 'hidden', ...(split && { position: 'relative', viewTransitionName: 'detail' }) } : undefined}
                  >
                    <MaybeScrollHost on={rail} keep={/^\/(note|m)\//.test(loc.pathname)}>
                      <PageBoundary>
                      <Routes>
                        <Route path="/note/:id" element={<Editor />} />
                        <Route path="/admin" element={<AdminHub />} />
                        <Route path="/trash" element={<Trash />} />
                        {MODULE_ROUTES.map(({ path, Page, redirect, module }) => (
                          <Route
                            key={path}
                            path={path}
                            element={<ModuleRoute id={module}>{Page ? <Page /> : <Navigate to={redirect} replace />}</ModuleRoute>}
                          />
                        ))}
                        <Route path="/m/:id/*" element={<CustomModulePage />} />
                        <Route path="/new" element={<NewNote />} />
                        <Route path="/lab/editor" element={<Suspense fallback={null}><EditorLab /></Suspense>} />
                        <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />
                        <Route
                          path="/settings"
                          element={<Settings themePref={themePref} setThemePref={setThemePref} onLogout={requestLogout} />}
                        />
                        <Route path="/settings/storage" element={<StoragePage />} />
                        {['reminders', 'archive', 'shared'].map((v) => (
                          <Route key={v} path={`/${v}`} element={<Navigate to={`/?view=${v}`} replace />} />
                        ))}
                        <Route path="/login" element={<Navigate to="/" replace />} />
                        <Route path="/signup" element={<Navigate to="/" replace />} />
                        <Route path="*" element={<NotFound />} />
                      </Routes>
                      </PageBoundary>
                    </MaybeScrollHost>
                  </Box>
                )}
              </Box>
            </PaneContext.Provider>
          </Box>
          <ShortcutsDialog open={help} onClose={() => setHelp(false)} />
          <WaitingFiles open={showFiles} onClose={() => setShowFiles(false)} />
          <MakeFile open={!!making?.on} kind={making?.kind} noteId={making?.noteId} onClose={() => setMaking((m) => ({ ...m, on: false }))} />
          <NavMenu open={drawer} onClose={() => setDrawer(false)} rail={rail} />
        </>
      )}
      <PdfViewer {...pdf} onClose={() => setPdf((p) => ({ ...p, open: false }))} />
      <ImageViewer {...picture} onClose={() => setPicture((p) => ({ ...p, open: false }))} />
      {/* It stays until it is answered, so it leaves the + button and a note's bar free. On a phone it waits while something is
          typed, as it would lie over that. */}
      <Snackbar
        open={needRefresh}
        message={t('A new version is available')}
        sx={{ bottom: aboveBar(), ...besideRail(rail), 'body:has(:is([contenteditable=true], textarea):focus) &': { display: { xs: 'none', sm: 'flex' } } }}
        action={
          <Button
            color="primary"
            onClick={() => {
              reloadAsked();
              updateServiceWorker(true);
            }}
          >
            {t('Reload')}
          </Button>
        }
      />
      {/* On wide screens with a note open, messages about the note show under the editor, not the list. (One that shows
          already stays where it is.) */}
      <Toast msg={msg} onClose={() => setMsg(null)} above={needRefresh} anchorOrigin={split && !msg?.shown ? { vertical: 'bottom', horizontal: 'right' } : undefined} />
      <UnsentNotesDialog
        open={!!confirmLogout}
        title={confirmLogout?.notes ? t('Sign out with unsynced notes?') : t('Sign out with files waiting?')}
        text={
          confirmLogout &&
          sentences(
            confirmLogout.notes > 0 &&
              tn(
                confirmLogout.notes,
                '{n} note has not been synced to the cloud yet. Signing out now will delete it from this device.',
                '{n} notes have not been synced to the cloud yet. Signing out now will delete them from this device.',
              ),
            confirmLogout.files > 0 &&
              tn(
                confirmLogout.files,
                "{n} file hasn't been uploaded to its note yet. Signing out now will delete it from this device.",
                "{n} files haven't been uploaded to their notes yet. Signing out now will delete them from this device.",
              ),
          )
        }
        notes={confirmLogout?.notes}
        files={confirmLogout?.files}
        action={t('Sign out anyway')}
        onCancel={() => setConfirmLogout(null)}
        onFiles={() => {
          setConfirmLogout(null);
          setShowFiles(true);
        }}
        onContinue={() => {
          setConfirmLogout(null);
          signOut();
        }}
      />
      <Backdrop open={signingOut} unmountOnExit sx={{ zIndex: (t) => t.zIndex.modal + 1, flexDirection: 'column', gap: 2, color: 'common.white' }}>
        <CircularProgress color="inherit" size={32} />
        <Typography>{t('Signing out…')}</Typography>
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
    // The Android status bar blends into the surface-coloured top bar. index.html has its colour for each theme of the device.
    for (const m of document.querySelectorAll('meta[name="theme-color"]')) {
      m.content = (themePref === 'system' ? m.media.includes('dark') : mode === 'dark') ? '#212121' : '#f5f5f5';
    }
    nameManifest(mode === 'dark');
  }, [mode, themePref]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ErrorBoundary fallback={(trouble) => <Trouble {...trouble} />}>
        <AuthProvider>
          <BrowserRouter>
            <Shell themePref={themePref} setThemePref={setThemePref} />
          </BrowserRouter>
        </AuthProvider>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
