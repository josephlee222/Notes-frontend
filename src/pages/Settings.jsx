import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Toolbar,
  Typography,
  useMediaQuery,
} from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import ChevronRight from '@mui/icons-material/ChevronRight';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import PlaylistAddCheckOutlined from '@mui/icons-material/PlaylistAddCheckOutlined';
import PhotoSizeSelectLargeOutlined from '@mui/icons-material/PhotoSizeSelectLargeOutlined';
import FormatColorTextOutlined from '@mui/icons-material/FormatColorTextOutlined';
import TextFieldsRounded from '@mui/icons-material/TextFieldsRounded';
import LockOutlined from '@mui/icons-material/LockOutlined';
import StorageOutlined from '@mui/icons-material/StorageOutlined';
import PasswordOutlined from '@mui/icons-material/PasswordOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import DevicesOtherOutlined from '@mui/icons-material/DevicesOtherOutlined';
import DeleteForeverOutlined from '@mui/icons-material/DeleteForeverOutlined';
import { usePref } from '../prefs';
import { isEnter } from '../keys';
import { hasPin, lockKind } from '../lock';
import InstallMobile from '@mui/icons-material/InstallMobile';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import FileUploadOutlined from '@mui/icons-material/FileUploadOutlined';
import NotificationsActiveOutlined from '@mui/icons-material/NotificationsActiveOutlined';
import { Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Switch, FormControlLabel } from '@mui/material';
import { useRef } from 'react';
import { isRunning, useJob } from '../backup/job';
import JobBar from '../backup/JobBar';
import { jobText, problems } from '../backup/summary';
import { disablePush, ensurePush, pushEndpoint, pushState } from '../push';
import { formatBytes } from '../format';
import LockSettings from '../components/LockSettings';
import TopBar from '../components/TopBar';
import { languageName, languagePref, t, tn } from '../i18n';
import { initial } from '../people';
import { LanguageChoice } from '../components/LanguagePicker';
import TranslateRounded from '@mui/icons-material/TranslateRounded';
import { useAuth } from '../AuthContext';
import { Api } from '../api';
import { useShell } from '../components/shell';
import { useOnline } from '../hooks';
import { API_ORIGIN, NAME_MAX } from '../config';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import { AccessTokens, AiSetup, AppDetail, ConnectedApps } from '../components/AiSettings';
import ViewSidebarOutlined from '@mui/icons-material/ViewSidebarOutlined';
import RailItemsPicker from '../components/RailSettings';
import { railSummary, useRailItems } from '../components/navItems';
import Page from '../components/Page';
import FeatureSettings from '../modules/FeatureSettings';
import { moduleOn, moduleState } from '../modules/state';
import { featuresSummary } from '../modules/features';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { lazyDialog } from '../lazyDialog';

// The Public notebooks module's settings page is its own chunk, fetched when opened.
const PublicNotebooks = lazyDialog(() => import('../modules/notebooks/NotebooksSettings'));
const ExportDialog = lazyDialog(() => import('../backup/ExportDialog'));
const ImportDialog = lazyDialog(() => import('../backup/ImportDialog'));

function Header({ children }) {
  return (
    <ListSubheader disableSticky sx={{ bgcolor: 'transparent', color: 'primary.main', fontWeight: 600, lineHeight: '40px', mt: 1.5, px: 2 }}>
      {children}
    </ListSubheader>
  );
}

function Row({ icon, primary, secondary, onClick, end, disabled }) {
  return (
    <ListItemButton onClick={onClick} disabled={disabled} sx={{ borderRadius: 0, minHeight: 56, py: 1.25, px: 2 }}>
      <ListItemIcon>{icon}</ListItemIcon>
      <ListItemText primary={primary} secondary={secondary} />
      {end}
    </ListItemButton>
  );
}

// Exporting or importing. While that goes on without its dialog, the row says how far it is.
function JobRow({ kind, secondary, ...row }) {
  const job = useJob();
  const mine = job?.kind === kind ? job : null;
  return (
    <Row
      {...row}
      disabled={isRunning(job) && !mine}
      secondary={
        <>
          {mine ? jobText(mine) : secondary}
          {isRunning(mine) && <JobBar progress={mine.progress} aria-hidden sx={{ height: 4, mt: 1 }} />}
        </>
      }
    />
  );
}

// A settings sub-page: full screen on phones, a dialog on larger screens.
function SubPage({ open, title, onClose, children, actions, small }) {
  const phone = useMediaQuery('(max-width:599px)');
  const full = phone && !small;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      fullScreen={full}
      // Full-screen sub-pages use the app background, not the lighter elevated dialog surface of dark mode.
      slotProps={full ? { paper: { sx: { bgcolor: 'background.default', backgroundImage: 'none' } } } : undefined}
    >
      {full ? (
        <AppBar position="sticky">
          <Toolbar>
            <IconButton edge="start" color="inherit" aria-label={t('Back')} onClick={onClose}>
              <ArrowBack />
            </IconButton>
            <Typography variant="h6" noWrap sx={{ ml: 1, flex: 1 }}>
              {title}
            </Typography>
          </Toolbar>
        </AppBar>
      ) : (
        <DialogTitle sx={{ overflowWrap: 'anywhere' }}>{title}</DialogTitle>
      )}
      <DialogContent sx={full ? { pt: 2 } : undefined}>{children}</DialogContent>
      {(actions || !full) && (
        <DialogActions>
          <Button color="inherit" onClick={onClose}>
            {actions ? t('Cancel') : t('Close')}
          </Button>
          {actions}
        </DialogActions>
      )}
    </Dialog>
  );
}

let deferredPrompt = null;
// The visit whose ?page= link was followed, so that the app drawn anew in another language doesn't open it again.
let followed = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
});

export default function Settings({ themePref, setThemePref, onLogout }) {
  const { user, setUser } = useAuth();
  const { toast, rail } = useShell();
  const [railItems] = useRailItems(user);
  const online = useOnline();
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwError, setPwError] = useState('');
  const [canInstall, setCanInstall] = useState(!!deferredPrompt);
  const [push, setPush] = useState('unknown');
  const [delOpen, setDelOpen] = useState(false);
  const [delPw, setDelPw] = useState('');
  const [delError, setDelError] = useState('');
  const [mdStyling, setMdStyling] = usePref('mdStyling');
  const [editorPref, setEditorPref] = usePref('editor');
  const [tickedToBottom, setTickedToBottom] = usePref('tickedToBottom');
  const [shrinkPhotos, setShrinkPhotos] = usePref('shrinkPhotos');

  useEffect(() => {
    pushState().then(setPush);
    Api.me()
      .then((r) => setUser(r.user || r))
      .catch(() => {});
  }, [setUser]);

  const togglePush = async (on) => {
    if (on) {
      const r = await ensurePush();
      setPush(r === 'error' ? 'off' : r);
      if (r === 'error') toast(t('Could not turn on notifications. Check your connection.'));
      if (r === 'denied') toast(t('Notifications are blocked in your browser settings'));
    } else {
      await disablePush();
      setPush('off');
    }
  };

  const deleteAccount = async () => {
    setDelError('');
    try {
      await Api.deleteAccount(delPw);
      setDelOpen(false);
      onLogout(true);
    } catch (e) {
      setDelError(e.message);
    }
  };

  const used = user?.storage_used || 0;
  const quota = user?.storage_quota;

  useEffect(() => {
    const h = () => setCanInstall(true);
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  const saveProfile = async () => {
    try {
      const res = await Api.updateMe({ display_name: displayName });
      setUser(res.user || res);
      toast(t('Profile saved'));
    } catch (e) {
      toast(e.message);
    }
  };

  const changePw = async (e) => {
    e.preventDefault();
    setPwError('');
    if (pw.next !== pw.confirm) {
      setPwError(t('New passwords do not match'));
      return false;
    }
    try {
      await Api.updateMe({ current_password: pw.current, new_password: pw.next, push_endpoint: pushEndpoint() });
      setPw({ current: '', next: '', confirm: '' });
      toast(t('Password changed. Other devices were signed out.'));
      return true;
    } catch (err) {
      setPwError(err.message);
      return false;
    }
  };

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    setCanInstall(false);
  };

  // 'theme' | 'language' | 'account' | 'password' | 'lock' | 'editor' | 'features' | 'notebooks' | 'ai' | 'grant' | 'export' | 'import';
  // the avatar menu's "Manage account" opens Account directly, and a module's "turned off" page opens Features (?page=features).
  // AI pages can also be opened by link (?page=ai|apps|tokens), e.g. from the OAuth server's documentation link.
  // Connected apps and access tokens are sections of the AI apps page; old links scroll to them.
  const { key: visit } = useLocation();
  const [linked] = useState(() => (visit === followed ? null : new URLSearchParams(location.search).get('page')));
  useEffect(() => {
    followed = visit;
  }, [visit]);
  const [page, setPage] = useState(() => (['account', 'features', 'export', 'import'].includes(linked) ? linked : ['ai', 'apps', 'tokens'].includes(linked) ? 'ai' : null));
  useEffect(() => {
    if (linked !== 'apps' && linked !== 'tokens') return;
    const t = setTimeout(() => document.getElementById(linked === 'apps' ? 'ai-apps' : 'ai-tokens')?.scrollIntoView({ block: 'start' }), 600);
    return () => clearTimeout(t);
  }, [linked]);
  const close = () => setPage(null);
  // An export or import that ends after its dialog was closed, and maybe this page too.
  const navigate = useNavigate();
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => (here.current = false);
  }, []);
  const said = (job) =>
    toast(
      jobText(job),
      (job.error || problems(job.result)) && { label: t('Details'), onClick: () => (here.current ? setPage(job.kind) : navigate(`/settings?page=${job.kind}`)), stays: 10000 },
    );
  const [grant, setGrant] = useState(null);
  const [aiRefresh, setAiRefresh] = useState(0);
  const [aiCount, setAiCount] = useState(null);
  const loadAiCount = () => {
    if (!navigator.onLine) return;
    Api.aiApps()
      .then((r) => setAiCount((r.apps || []).length))
      .catch(() => {});
  };
  useEffect(loadAiCount, [aiRefresh]);
  const themeLabel = { system: t('System default'), light: t('Light', { ctx: 'theme' }), dark: t('Dark', { ctx: 'theme' }) }[themePref];

  return (
    <Page header={<TopBar title={t('Settings')} />}>
      <Box sx={{ pb: 6, maxWidth: 640, mx: 'auto' }}>
        <List disablePadding>
          <ListItemButton onClick={() => setPage('account')} sx={{ py: 2, borderRadius: 0 }} aria-label={t('Account')}>
            <ListItemAvatar>
              <Avatar sx={{ bgcolor: 'accent.main', color: 'accent.contrastText', width: 48, height: 48, mr: 1.5 }}>
                {initial(user?.display_name || user?.username)}
              </Avatar>
            </ListItemAvatar>
            <ListItemText primary={user?.display_name || user?.username} secondary={`@${user?.username}${user?.is_admin ? ` · ${t('Admin')}` : ''}`} slotProps={{ primary: { sx: { fontWeight: 600, fontSize: 18 } } }} />
            <ChevronRight color="action" />
          </ListItemButton>

          {canInstall && (
            <Row icon={<InstallMobile />} primary={t('Install app')} secondary={t('Add Cloud Notepad to your home screen. It works offline too.')} onClick={install} />
          )}

          <Header>{t('General')}</Header>
          <Row icon={<DarkModeOutlined />} primary={t('Theme')} secondary={themeLabel} onClick={() => setPage('theme')} />
          <Row icon={<TranslateRounded />} primary={t('Language')} secondary={languagePref() === 'system' ? t('System default ({language})', { language: languageName() }) : languageName()} onClick={() => setPage('language')} />
          <Row icon={<TextFieldsRounded />} primary={t('Editor')} secondary={editorPref === 'rich' ? t('Rich text') : 'Markdown'} onClick={() => setPage('editor')} />
          {rail && <Row icon={<ViewSidebarOutlined />} primary={t('Navigation rail')} secondary={railSummary(railItems)} onClick={() => setPage('rail')} />}
          {user?.modules?.length > 0 && <Row icon={<ExtensionOutlined />} primary={t('Features')} secondary={featuresSummary(user.modules)} onClick={() => setPage('features')} />}
          {editorPref !== 'rich' && <Row
            icon={<FormatColorTextOutlined />}
            primary={t('Format Markdown while editing')}
            secondary={t('Dim symbols like ## and |, and make headings stand out')}
            onClick={() => setMdStyling(!mdStyling)}
            end={<Switch edge="end" checked={!!mdStyling} tabIndex={-1} slotProps={{ input: { 'aria-label': t('Format Markdown while editing') } }} />}
          />}
          <Row
            icon={<PlaylistAddCheckOutlined />}
            primary={t('Move ticked items to the bottom')}
            secondary={t('In checklists, group ticked items under the list')}
            onClick={() => setTickedToBottom(!tickedToBottom)}
            end={<Switch edge="end" checked={!!tickedToBottom} tabIndex={-1} slotProps={{ input: { 'aria-label': t('Move ticked items to the bottom') } }} />}
          />
          <Row
            icon={<PhotoSizeSelectLargeOutlined />}
            primary={t('Make photos smaller before uploading')}
            secondary={t('Much faster on mobile data. Photos stay sharp, up to 2560 px.')}
            onClick={() => setShrinkPhotos(!shrinkPhotos)}
            end={<Switch edge="end" checked={!!shrinkPhotos} tabIndex={-1} slotProps={{ input: { 'aria-label': t('Make photos smaller before uploading') } }} />}
          />
          {moduleOn(user, 'reminders') && <Row
            icon={<NotificationsActiveOutlined />}
            primary={t('Reminder notifications')}
            secondary={
              push === 'denied'
                ? t('Blocked. Allow notifications for this site in your browser settings.')
                : push === 'unsupported'
                  ? t('Not supported here. On iPhone, add the app to your home screen first.')
                  : t('On this device')
            }
            disabled={push === 'unsupported' || push === 'denied' || !online}
            onClick={() => togglePush(push !== 'subscribed')}
            end={<Switch edge="end" checked={push === 'subscribed'} tabIndex={-1} disabled={push === 'unsupported' || push === 'denied' || !online} slotProps={{ input: { 'aria-label': t('Reminder notifications') } }} />}
          />}

          <Header>{t('Sharing')}</Header>
          {moduleOn(user, 'notebooks') && <Row icon={<PublicOutlined />} primary={t('Public notebooks')} secondary={t("Labels you've published as read-only websites")} onClick={() => setPage('notebooks')} />}

          {moduleState(user, 'ai')?.reason !== 'admin_off' && <Row
            icon={<SmartToyOutlined />}
            primary={t('AI apps')}
            secondary={
              user?.mcp_enabled
                ? aiCount == null
                  ? t('On', { ctx: 'status' })
                  : tn(aiCount, 'On · {n} connected app', 'On · {n} connected apps')
                : t('Off · let Claude and other AI apps use your notes')
            }
            onClick={() => setPage('ai')}
          />}

          <Header>{t('Security')}</Header>
          {(moduleOn(user, 'lock') || hasPin(user)) && <Row icon={<LockOutlined />} primary={t('Note lock')} secondary={!hasPin(user) ? t('Set a PIN or passphrase to lock and encrypt notes') : lockKind(user) === 'passphrase' ? t('Passphrase set · locked notes are encrypted') : t('PIN set · locked notes are encrypted')} onClick={() => setPage('lock')} />}

          <Header>{t('Storage and data')}</Header>
          <ListItem sx={{ py: 1.25, px: 2 }}>
            <ListItemIcon>
              <StorageOutlined />
            </ListItemIcon>
            <ListItemText
              primary={t('Storage')}
              secondary={
                <>
                  {quota != null
                    ? t('{used} of {quota} used. Uploaded images count toward it.', { used: formatBytes(used), quota: formatBytes(quota) })
                    : t('{used} used · No limit. Uploaded images count toward it.', { used: formatBytes(used) })}
                  {quota != null && (
                    <LinearProgress
                      component="span"
                      variant="determinate"
                      value={Math.min(100, (used / Math.max(quota, 1)) * 100)}
                      color={used / quota > 0.9 ? 'error' : 'primary'}
                      sx={{ display: 'block', height: 6, borderRadius: '3px', mt: 1 }}
                    />
                  )}
                </>
              }
            />
          </ListItem>
          <JobRow kind="export" icon={<FileDownloadOutlined />} primary={t('Export notes')} secondary={t('Save all notes, pictures and files in a zip')} onClick={() => setPage('export')} />
          <JobRow kind="import" icon={<FileUploadOutlined />} primary={t('Import notes')} secondary={t('From an export, Obsidian, Google Keep or Markdown files')} onClick={() => setPage('import')} />
        </List>

        <SubPage open={page === 'theme'} title={t('Theme')} onClose={close} small>
          <RadioGroup value={themePref} onChange={(e) => { setThemePref(e.target.value); close(); }} sx={{ px: 1 }}>
            {['system', 'light', 'dark'].map((v) => (
              <FormControlLabel key={v} value={v} control={<Radio />} label={{ system: t('System default'), light: t('Light', { ctx: 'theme' }), dark: t('Dark', { ctx: 'theme' }) }[v]} sx={{ minHeight: 48 }} />
            ))}
          </RadioGroup>
        </SubPage>

        <SubPage open={page === 'language'} title={t('Language')} onClose={close} small>
          <LanguageChoice onDone={close} onError={toast} />
        </SubPage>

        <SubPage open={page === 'editor'} title={t('Editor')} onClose={close} small>
          <RadioGroup value={editorPref} onChange={(e) => { setEditorPref(e.target.value); close(); }} sx={{ px: 1 }}>
            <FormControlLabel value="markdown" control={<Radio />} label={<EditorChoice title="Markdown" text={t('Type Markdown as plain text, with symbols like ## and **')} />} sx={{ minHeight: 56, py: 0.5 }} />
            <FormControlLabel value="rich" control={<Radio />} label={<EditorChoice title={t('Rich text')} text={t('Formatting shows as you type. Notes are still saved as Markdown.')} />} sx={{ minHeight: 56, py: 0.5 }} />
          </RadioGroup>
        </SubPage>

        <SubPage open={page === 'rail'} title={t('Navigation rail')} onClose={close}>
          <RailItemsPicker user={user} />
        </SubPage>

        <SubPage open={page === 'features'} title={t('Features')} onClose={close}>
          <FeatureSettings online={online} />
        </SubPage>

        <SubPage open={page === 'notebooks'} title={t('Public notebooks')} onClose={close}>
          <PublicNotebooks open={page === 'notebooks'} user={user} online={online} />
        </SubPage>

        {/* One page for AI apps: the switch, how to connect, connected apps and access tokens. */}
        <SubPage
          open={page === 'ai'}
          title={t('AI apps')}
          onClose={() => {
            close();
            Api.me().then((r) => setUser(r.user || r)).catch(() => {});
            loadAiCount();
          }}
        >
          <AiSetup open={page === 'ai'} online={online} toast={toast} />
          <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mt: 4, mb: 0.5 }} id="ai-apps">
            {t('Connected apps')}
          </Typography>
          <ConnectedApps open={page === 'ai'} online={online} refresh={aiRefresh} onOpen={(g) => { setGrant(g); setPage('grant'); }} />
          <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mt: 4, mb: 0.5 }} id="ai-tokens">
            {t('Access tokens')}
          </Typography>
          <AccessTokens open={page === 'ai'} online={online} toast={toast} refresh={aiRefresh} onOpen={(g) => { setGrant(g); setPage('grant'); }} />
        </SubPage>

        <SubPage open={page === 'grant'} title={grant?.name || ''} onClose={() => setPage('ai')}>
          <AppDetail
            grant={page === 'grant' ? grant : null}
            online={online}
            toast={toast}
            onDone={() => { setAiRefresh((n) => n + 1); setPage('ai'); }}
          />
        </SubPage>

        <SubPage open={page === 'lock'} title={t('Note lock')} onClose={close}>
          <LockSettings online={online} />
        </SubPage>

        <ExportDialog open={page === 'export'} onClose={close} said={said} />
        <ImportDialog
          open={page === 'import'}
          onClose={() => {
            close();
            Api.me().then((r) => setUser(r.user || r)).catch(() => {}); // the space its files take
          }}
          said={said}
        />

        <SubPage open={page === 'account'} title={t('Account')} onClose={close}>
          <Stack spacing={2} sx={{ pt: 1, alignItems: 'center' }}>
            <Avatar sx={{ bgcolor: 'accent.main', color: 'accent.contrastText', width: 72, height: 72, fontSize: 32 }}>
              {initial(displayName || user?.username)}
            </Avatar>
            <Typography color="text.secondary">@{user?.username}{user?.is_admin ? ` · ${t('Admin')}` : ''}</Typography>
          </Stack>
          <Stack spacing={2} sx={{ pt: 3 }}>
            <TextField
              label={t('Display name')}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              onKeyDown={(e) => isEnter(e) && displayName !== (user?.display_name || '') && saveProfile()}
              slotProps={{
                htmlInput: { maxLength: NAME_MAX },
                input: {
                  endAdornment: displayName !== (user?.display_name || '') && (
                    <Button size="small" onClick={saveProfile} disabled={!online}>
                      {t('Save')}
                    </Button>
                  ),
                },
              }}
              helperText={t('Shown to people you share notes with')}
            />
            <TextField label={t('Username')} value={user?.username || ''} disabled helperText={t("Usernames can't be changed")} />
          </Stack>
          <List sx={{ mx: -3, mt: 1 }}>
            <Row icon={<PasswordOutlined />} primary={t('Change password')} onClick={() => setPage('password')} disabled={!online} />
            <Row
              icon={<DevicesOtherOutlined />}
              primary={t('Sign out other devices')}
              secondary={t('Keeps you signed in here')}
              disabled={!online}
              onClick={async () => {
                try {
                  await Api.logoutAll(pushEndpoint());
                  toast(t('Other devices were signed out'));
                } catch (e) {
                  toast(e.message || t('Could not sign out other devices'));
                }
              }}
            />
            <Row icon={<LogoutOutlined />} primary={t('Sign out')} onClick={() => onLogout()} />
            <Row icon={<DeleteForeverOutlined color="error" />} primary={<Box component="span" sx={{ color: 'error.main' }}>{t('Delete account')}</Box>} onClick={() => setDelOpen(true)} disabled={!online} />
          </List>
        </SubPage>

        <SubPage
          open={page === 'password'}
          title={t('Change password')}
          onClose={() => setPage('account')}
          actions={
            <Button type="submit" form="pw-form" variant="contained" disabled={!online}>
              {t('Change password')}
            </Button>
          }
        >
          <Stack spacing={2} component="form" id="pw-form" onSubmit={async (e) => { if (await changePw(e)) setPage('account'); }} sx={{ pt: 1 }}>
            {pwError && <Alert severity="error">{pwError}</Alert>}
            <TextField label={t('Current password')} type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
            <TextField label={t('New password')} type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
            <TextField label={t('Confirm new password')} type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required />
          </Stack>
        </SubPage>

        <Dialog open={delOpen} onClose={() => setDelOpen(false)} fullWidth maxWidth="xs">
          <DialogTitle>{t('Delete your account?')}</DialogTitle>
          <DialogContent>
            <Stack spacing={2}>
              <Typography color="text.secondary">{t('This permanently deletes your account, notes and images.')}</Typography>
              {delError && <Alert severity="error">{delError}</Alert>}
              <TextField label={t('Password')} type="password" value={delPw} onChange={(e) => setDelPw(e.target.value)} autoComplete="current-password" />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button color="inherit" onClick={() => setDelOpen(false)}>
              {t('Cancel')}
            </Button>
            <Button color="error" variant="contained" disabled={!delPw} onClick={deleteAccount}>
              {t('Delete account')}
            </Button>
          </DialogActions>
        </Dialog>

        <Typography variant="caption" color="text.disabled" align="center" sx={{ display: 'block', mt: 3 }}>
          Cloud Notepad · API {API_ORIGIN}
        </Typography>
      </Box>
    </Page>
  );
}

function EditorChoice({ title, text }) {
  return (
    <Box component="span" sx={{ display: 'block' }}>
      <Box component="span" sx={{ display: 'block' }}>{title}</Box>
      <Box component="span" sx={{ display: 'block', typography: 'body2', color: 'text.secondary' }}>{text}</Box>
    </Box>
  );
}
