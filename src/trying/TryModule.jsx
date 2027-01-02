import { useCallback, useId, useMemo, useState } from 'react';
import { Box, Button, CircularProgress, DialogActions, IconButton, ThemeProvider, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import { api } from '../api';
import { AuthContext } from '../AuthContext';
import FullScreenDialog from '../components/FullScreenDialog';
import { hiddenSx } from '../components/hiddenSx';
import Markdown from '../components/Markdown';
import { ScrollerContext } from '../components/pane';
import { ShellContext } from '../components/shell';
import Toast from '../components/Toast';
import { usePhone } from '../components/usePhone';
import { t } from '../i18n';
import { DUR, EASE, transition } from '../motion';
import { buildTheme } from '../theme';
import { getAppearance } from '../appearance';
import { useLoad } from '../useReset';
import { modulePath, pageSlot, translated } from '../modules/custom/info';
import ModuleBar from '../modules/custom/ModuleBar';
import { ModuleView, StateView } from '../modules/custom/ModuleView';
import { ServerContext } from '../modules/custom/server';
import { SPINNER_DELAY } from '../modules/custom/useModuleFrame';
import TryNote from './TryNote';
import { tryServer } from './tryServer';

const quiet = () => {};
const FIRST_NOTE = 'sample-2'; // the one it begins with: some text, and things to do with a date (madeUpNotes.js)
const FEATURES = ['reminders', 'tasks'].map((id) => ({ id, enabled: true }));
const IN_A_NOTE = ['codeblock', 'panel', 'note_action'];
const LOW = '(max-height: 480px) and (orientation: landscape)'; // a phone that is held sideways

/** Unpacks it on the server, which gives what the app knows of an installed one. Nobody else can find the address where its files are then. */
function unpack({ ask, file }) {
  const form = file && new FormData();
  form?.append('file', file);
  return api('/api/admin/module-tries', { method: 'POST', retry: true, ...(form ? { form } : { body: { asked: ask } }) }).then(({ info }) => translated({ id: info.id, custom: info }).custom);
}

/**
 * The window where an admin tries a module before it is installed: it runs in the same kind of frame as an installed one, in all the places where it
 * shows, with made-up notes (tryServer.js) and without the internet (the server says so to the browser). All of it is gone when the window closes.
 *   ask or file   the request that it came with (packageAsks.js), or its zip
 *   name, version
 *   onFail(e)     the server couldn't give it. The window says why, unless it is closed then
 *   children      buttons at its foot
 */
export default function TryModule({ open, onClose, ask, file, name, version, onFail, children }) {
  const narrow = usePhone();
  const low = useMediaQuery(LOW);
  const phone = narrow || low; // it has the whole screen
  const app = useTheme().palette.mode;
  const [mode, setMode] = useState(null); // 'dark' or 'light'; null: as the app
  const dark = (mode || app) === 'dark';
  const other = dark ? t('Light', { ctx: 'theme' }) : t('Dark', { ctx: 'theme' });
  const quietLine = t('Sample notes, no internet, nothing saved');
  return (
    <FullScreenDialog
      open={open}
      onClose={onClose}
      title={t('Preview: {name} {version}', { name, version })}
      subtitle={narrow && !low ? undefined : quietLine}
      tools={
        <>
          <Tooltip title={other}>
            <IconButton color="inherit" aria-label={other} onClick={() => setMode(dark ? 'light' : 'dark')}>
              {dark ? <LightModeOutlined /> : <DarkModeOutlined />}
            </IconButton>
          </Tooltip>
          {low && children}
        </>
      }
      page={low}
      bare
      maxWidth="lg"
      paperSx={phone ? undefined : { height: '86%' }}
      data-testid="try-module"
    >
      {narrow && !low && (
        <Typography variant="caption" color="textSecondary" sx={{ px: 2, pb: 1 }}>
          {quietLine}
        </Typography>
      )}
      <Trial what={{ ask, file }} name={name} dark={dark} phone={phone} foot={!!children && !low} onFail={onFail} onClose={onClose} />
      {children && !low && <DialogActions sx={phone ? { p: 2, pb: 'calc(16px + env(safe-area-inset-bottom))', '& > *': { flex: 1, minHeight: 48 } } : { px: 2.5, py: 1.5 }}>{children}</DialogActions>}
    </FullScreenDialog>
  );
}

/** What is in the window, for as long as that is open. */
function Trial({ what, name, dark, phone, foot, onFail, onClose }) {
  const { data: info, error, cause, reload } = useLoad(true, () => unpack(what).catch((e) => (onFail?.(e), Promise.reject(e))), []);
  const room = { flex: 1, minHeight: 0, position: 'relative', bgcolor: phone || dark ? 'action.hover' : 'action.selected', ...(phone && { borderTop: 1, borderColor: 'divider' }) };
  if (info) return <Running info={info} dark={dark} phone={phone} foot={foot} sx={room} />;
  const sure = cause?.status >= 400 && cause.status < 500; // (Once more would say the same.)
  return (
    <Box aria-busy={!error} sx={{ ...room, display: 'grid', overflowY: 'auto', alignItems: error ? 'start' : 'center', justifyItems: 'center' }}>
      {error ? (
        <Box role="alert">
          <StateView
            Icon={ErrorOutlineRounded}
            title={t("Couldn't preview {name}", { name })}
            actions={
              <Button variant="contained" disableElevation onClick={sure ? onClose : reload} sx={{ borderRadius: 99, px: 3 }}>
                {sure ? t('Close') : t('Try again')}
              </Button>
            }
          >
            {error}
          </StateView>
        </Box>
      ) : (
        <CircularProgress size={32} aria-label={t('Opening {name}', { name })} sx={{ '@keyframes tryWait': { from: { opacity: 0 } }, animation: `tryWait ${DUR.medium1}ms linear ${SPINNER_DELAY}ms backwards` }} />
      )}
    </Box>
  );
}

// Both places go on running: the one that isn't looked at lies under the other.
const layer = (shown) => ({ position: 'absolute', inset: 0, bgcolor: 'background.default', zIndex: shown ? 1 : 0, opacity: shown ? 1 : 0, transition: transition('opacity', DUR.short4, EASE.standard) });
const Words = ({ children }) => <Markdown pictures={false}>{children}</Markdown>; // (A picture from anywhere would tell its server that somebody tries this.)

function Running({ info, dark, phone, foot, sx }) {
  const { id } = info;
  const outer = useTheme();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const theme = useMemo(() => {
    const its = dark === (outer.palette.mode === 'dark') ? outer : buildTheme(dark ? 'dark' : 'light', reduced, getAppearance());
    return { ...its, zIndex: { ...its.zIndex, drawer: its.zIndex.modal } }; // (A panel over the note lies over this window, too.)
  }, [outer, dark, reduced]);

  const page = pageSlot(info);
  const inNote = info.slots.some((s) => IN_A_NOTE.includes(s.type));
  const [place, setPlace] = useState(page ? 'page' : 'note');
  const [note, setNote] = useState(page ? null : FIRST_NOTE); // (That place starts when it is looked at.)
  const go = (to) => {
    setPlace(to);
    if (to === 'note') setNote((now) => now || FIRST_NOTE);
  };

  const [message, setMessage] = useState(null);
  const toast = useCallback((text, action) => setMessage((last) => ({ text, action, key: (last?.key || 0) + 1 })), []);
  const [granted, setGranted] = useState(info.permissions);
  const auth = useMemo(() => ({ user: { modules: [{ id, name: info.name, enabled: true, custom: { ...info, granted } }, ...FEATURES] }, updateUser: quiet }), [id, info, granted]);
  const [server] = useState(() =>
    tryServer({
      consent: (allow, { optional = [] }) => setGranted((now) => (allow ? [...new Set([...now, ...optional])] : now.filter((p) => !optional.includes(p)))),
      openNote: (to) => {
        if (!inNote || !to) return toast(t('Opens a note when installed'));
        setNote(to);
        return setPlace('note');
      },
      navigate: (path) => (page && new URL(path, window.location.origin).pathname === modulePath(id) ? setPlace('page') : toast(t('Opens {path} when installed', { path }))),
    }),
  );
  const shell = useMemo(() => ({ openDrawer: quiet, makeFile: quiet, openPdf: quiet, openPicture: quiet, closeViews: quiet, rail: true, taken: phone ? 0 : 96, toast }), [phone, toast]);
  const [box, setBox] = useState(null); // (The bar looks at this to see whether the page scrolled, and not at the page under the window.)

  return (
    <Box sx={{ ...sx, display: 'flex', flexDirection: 'column', gap: phone ? 0 : 1.5, p: phone ? 0 : 2 }}>
      {page && inNote && <Places value={place} onChange={go} phone={phone} />}
      <ThemeProvider theme={theme}>
        <AuthContext value={auth}>
          <ShellContext value={shell}>
            <ServerContext value={server}>
              <ScrollerContext value={box}>
                <Box
                  ref={setBox}
                  sx={{
                    flex: 1,
                    minHeight: 0,
                    position: 'relative',
                    overflow: 'hidden',
                    color: 'text.primary',
                    ...(!phone && { borderRadius: '20px', boxShadow: 1 }),
                    '--edge-t': '0px',
                    ...(phone && !foot && { mb: 'env(safe-area-inset-bottom)' }),
                    '& .MuiAppBar-root': { viewTransitionName: 'none' },
                  }}
                >
                  {page && (
                    <Box inert={place !== 'page'} sx={layer(place === 'page')}>
                      <Page user={auth.user} slot={page} shown={place === 'page'} toast={toast} />
                    </Box>
                  )}
                  {note && (
                    <Box inert={place !== 'note'} sx={layer(place === 'note')}>
                      <TryNote user={auth.user} notes={server.notes} id={note} Words={Words} inside top={Title} />
                    </Box>
                  )}
                </Box>
              </ScrollerContext>
            </ServerContext>
          </ShellContext>
        </AuthContext>
      </ThemeProvider>
      <Toast msg={message} onClose={() => setMessage(null)} />
    </Box>
  );
}

const Title = (note) => (
  <Typography variant="h5" component="h3" sx={{ maxWidth: 760, mx: 'auto', px: 2, pt: 3, overflowWrap: 'anywhere' }}>
    {note.title || t('Untitled')}
  </Typography>
);

/** Its page with the app's bar above it, as in custom/CustomModulePage.jsx. What opens a window of the app there only says so here. */
function Page({ user, slot, shown, toast }) {
  const { id, custom: info } = user.modules[0];
  const module = useMemo(() => ({ id, info, slot }), [id, info, slot]);
  const [bar, setBar] = useState(null);
  const notHere = async () => {
    toast(t('Not available in preview'));
    return null;
  };
  const ui = { bar: setBar, offer: notHere, share: notHere, report: notHere };
  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* (Out of sight it takes no step Back for itself.) */}
      <ModuleBar name={slot.title || info.name} bar={shown ? bar : null} onLeave={quiet} />
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <ModuleView module={module} ui={ui} onCancel={quiet} />
      </Box>
    </Box>
  );
}

/** Where to look at it: on its page, or in a note. */
function Places({ value, onChange, phone }) {
  const name = useId();
  return (
    <Box role="radiogroup" aria-label={t('Placement')} sx={{ alignSelf: 'center', display: 'flex', my: phone ? 1 : 0, border: 1, borderColor: 'divider', borderRadius: '99px', bgcolor: 'background.paper' }}>
      {[
        ['page', t('Page')],
        ['note', t('Note')],
      ].map(([id, label]) => (
        <Box
          key={id}
          component="label"
          sx={{
            position: 'relative',
            display: 'grid',
            placeItems: 'center',
            minHeight: phone ? 44 : 36,
            minWidth: 112,
            px: 2,
            borderRadius: '99px',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: 500,
            transition: transition(['background-color', 'color'], DUR.short4, EASE.standard),
            ...(value === id && { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }),
            '&:has(:focus-visible)': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '2px' },
          }}
        >
          <Box component="input" type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} sx={hiddenSx} />
          {label}
        </Box>
      ))}
    </Box>
  );
}
