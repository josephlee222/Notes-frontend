import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, CircularProgress, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useNavigate, useParams } from 'react-router-dom';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import StorageOutlined from '@mui/icons-material/StorageOutlined';
import NotificationsActiveOutlined from '@mui/icons-material/NotificationsActiveOutlined';
import TopBar from '../../components/TopBar';
import NotFound from '../../pages/NotFound';
import { Api } from '../../api';
import { useAuth } from '../../AuthContext';
import { useShell } from '../../components/shell';
import { useOnline } from '../../hooks';
import { DUR, EASE, transition, useEnterClass } from '../../motion';
import { lazyPage } from '../../lazyPage';
import { useLatest } from '../../useLatest';
import { connectModule, themeTokens } from './bridge';
import { customEntry, iconFor, missingConsent, pageSlot, permissionLong, permissionShort } from './info';

const ModuleOffPage = lazyPage(() => import('../ModuleOff'));

const PERMISSION_ICONS = {
  'notes.read': VisibilityOutlined,
  'notes.write': EditNoteOutlined,
  'labels.read': LabelOutlined,
  storage: StorageOutlined,
  events: NotificationsActiveOutlined,
};
// Show a spinner only if the module is slow to start, so a quick one just fades in.
const SPINNER_DELAY = 400;
// A module that never says hello (no SDK) is shown once its page has loaded and this much time passed.
const HELLO_WAIT = 1500;
// Nothing at all after this long: offer to try again.
const GIVE_UP = 15000;

/** A page for a custom module (its "page" slot), at /m/<id>. */
export default function CustomModulePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const online = useOnline();
  const entry = customEntry(user, id);
  const info = entry?.custom;
  const slot = pageSlot(info);
  if (!entry || !slot) return <NotFound />;
  if (!entry.enabled) return <ModuleOffPage id={id} />;
  const title = slot.title || info.name;
  return (
    <Box sx={{ height: 'var(--app-h)', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <TopBar title={title} />
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative' }}>
        {!online ? (
          <StateView Icon={CloudOffOutlined} title={`Connect to the internet to use ${info.name}`}>
            Modules made outside the app open only while you&apos;re online. Your notes are still here.
          </StateView>
        ) : missingConsent(info).length ? (
          <Consent id={id} info={info} />
        ) : (
          // A new version starts afresh.
          <ModuleFrame key={info.version} id={id} info={info} slot={slot} title={title} />
        )}
      </Box>
    </Box>
  );
}

function StateView({ Icon, title, children, actions }) {
  const enter = useEnterClass('anim-rise-in');
  return (
    <Box className={enter} sx={{ maxWidth: 440, mx: 'auto', px: 3, pt: { xs: 6, sm: 10 }, pb: 4, textAlign: 'center' }}>
      <Box sx={{ width: 88, height: 88, mx: 'auto', borderRadius: '28px', display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary' }}>
        <Icon sx={{ fontSize: 44 }} />
      </Box>
      <Typography variant="h6" sx={{ mt: 2.5, fontWeight: 600 }}>
        {title}
      </Typography>
      {children && (
        <Typography component="div" color="text.secondary" sx={{ mt: 1 }}>
          {children}
        </Typography>
      )}
      {actions && <Box sx={{ mt: 3, display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>{actions}</Box>}
    </Box>
  );
}

/** First open (or an update that asks for more): say what the module wants to do, in plain words. */
function Consent({ id, info }) {
  const { updateUser } = useAuth();
  const { toast } = useShell();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const missing = missingConsent(info);
  const again = (info.granted || []).length > 0;
  const Icon = iconFor(info, ExtensionOutlined);
  const allow = async () => {
    setBusy(true);
    try {
      const list = await Api.moduleConsent(id, true);
      updateUser((u) => ({ ...u, modules: list }));
    } catch (e) {
      toast(e.message || "Couldn't save that. Try again.");
      setBusy(false);
    }
  };
  return (
    <Box sx={{ height: '100%', overflowY: 'auto' }}>
      <StateView
        Icon={Icon}
        title={again ? `${info.name} has been updated` : `Allow ${info.name}?`}
        actions={
          <>
            <Button color="inherit" onClick={() => nav('/')} sx={{ borderRadius: 99, px: 2 }}>
              Not now
            </Button>
            <Button
              variant="contained"
              disableElevation
              disabled={busy}
              onClick={allow}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}
              sx={{ borderRadius: 99, px: 3 }}
              data-testid="module-allow"
            >
              Allow
            </Button>
          </>
        }
      >
        {again ? 'The new version would also like to:' : `${info.name} was added by your admin. It would like to:`}
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mt: 2.5, textAlign: 'left', display: 'grid', gap: 1 }}>
          {missing.map((p, i) => {
            const PIcon = PERMISSION_ICONS[p] || ExtensionOutlined;
            return (
              <Box
                component="li"
                key={p}
                sx={{
                  display: 'flex',
                  gap: 2,
                  alignItems: 'flex-start',
                  p: 1.5,
                  pr: 2,
                  borderRadius: 3,
                  bgcolor: 'action.hover',
                  '@keyframes permIn': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
                  animation: `permIn ${DUR.medium2}ms ${EASE.emphasizedDecelerate} ${80 + i * 40}ms both`,
                  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                }}
              >
                <PIcon sx={{ mt: 0.25, color: 'text.primary' }} />
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    {permissionShort(p)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {permissionLong(p)}.
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
          It runs apart from the app and never sees your password. You can take this back in Settings › Features.
        </Typography>
      </StateView>
    </Box>
  );
}

/** The module's page in a sandboxed frame, talking to the app through the bridge. */
function ModuleFrame({ id, info, slot, title }) {
  const theme = useTheme();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const nav = useNavigate();
  const { toast } = useShell();
  const frame = useRef(null);
  const bridge = useRef(null);
  // 'loading' -> 'ready' (hello, or loaded without the SDK) | 'failed'
  const [phase, setPhase] = useState('loading');
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const tokens = useMemo(() => themeTokens(theme, reduced), [theme, reduced]);
  const latest = useLatest({ tokens, granted: info.granted, toast, nav });

  useEffect(() => {
    const el = frame.current;
    const now = latest.current;
    const b = connectModule({
      frame: el,
      module: { id, name: info.name, version: info.version },
      theme: now.tokens,
      granted: now.granted,
      call: (method, params) => Api.moduleCall(id, method, params),
      ui: {
        toast: (m) => latest.current.toast(m),
        openNote: (noteId) => latest.current.nav(`/note/${noteId}`),
        navigate: (to) => latest.current.nav(to),
      },
      onHello: () => setPhase('ready'),
    });
    bridge.current = b;
    return () => b.dispose();
  }, [id, info.name, info.version, attempt, latest]);

  useEffect(() => bridge.current?.theme(tokens), [tokens]);
  useEffect(() => bridge.current?.granted(info.granted), [info.granted]);

  useEffect(() => {
    if (phase !== 'loading') return undefined;
    const spin = setTimeout(() => setSlow(true), SPINNER_DELAY);
    const fail = setTimeout(() => setPhase('failed'), GIVE_UP);
    return () => (clearTimeout(spin), clearTimeout(fail));
  }, [phase, attempt]);
  // Loaded but silent (a module without the SDK): show it anyway after a moment.
  useEffect(() => {
    if (!loaded || phase !== 'loading') return undefined;
    const t = setTimeout(() => setPhase('ready'), HELLO_WAIT);
    return () => clearTimeout(t);
  }, [loaded, phase]);

  const retry = () => {
    setPhase('loading');
    setLoaded(false);
    setSlow(false);
    setAttempt((a) => a + 1);
  };
  const ready = phase === 'ready';
  return (
    <>
      <Box
        component="iframe"
        key={attempt}
        ref={frame}
        title={title}
        src={info.base + slot.entry}
        // No allow-same-origin: the page gets an origin of its own ("null"), so modules can't share storage.
        sandbox="allow-scripts allow-forms"
        allow=""
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        data-testid="module-frame"
        data-ready={ready ? '1' : '0'}
        sx={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 0,
          display: 'block',
          colorScheme: theme.palette.mode,
          bgcolor: 'background.default',
          opacity: ready ? 1 : 0,
          transform: ready || reduced ? 'none' : 'translateY(8px)',
          transition: `${transition('opacity', DUR.medium2, EASE.standard)}, ${transition('transform', DUR.medium2, EASE.emphasizedDecelerate)}`,
          visibility: phase === 'failed' ? 'hidden' : 'visible',
        }}
      />
      {phase === 'loading' && (
        <Box
          aria-live="polite"
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            pointerEvents: 'none',
            opacity: slow ? 1 : 0,
            transition: transition('opacity', DUR.medium1, EASE.standard),
          }}
        >
          <CircularProgress size={32} aria-label={`Opening ${info.name}`} />
        </Box>
      )}
      {phase === 'failed' && (
        <Box sx={{ position: 'absolute', inset: 0, overflowY: 'auto' }}>
          <StateView
            Icon={ErrorOutlineRounded}
            title={`${info.name} didn't open`}
            actions={
              <Button variant="contained" disableElevation onClick={retry} sx={{ borderRadius: 99, px: 3 }}>
                Try again
              </Button>
            }
          >
            It may be having trouble, or the connection is slow.
          </StateView>
        </Box>
      )}
    </>
  );
}
