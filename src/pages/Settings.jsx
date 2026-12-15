import { useEffect, useState } from 'react';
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
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import NotebookDialog from '../components/NotebookDialog';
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
import { hasPin, lockKind } from '../lock';
import InstallMobile from '@mui/icons-material/InstallMobile';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import FileUploadOutlined from '@mui/icons-material/FileUploadOutlined';
import NotificationsActiveOutlined from '@mui/icons-material/NotificationsActiveOutlined';
import { Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Switch, FormControlLabel } from '@mui/material';
import { useRef } from 'react';
import { exportNotes, importFiles } from '../backup';
import { disablePush, ensurePush, pushState } from '../push';
import { formatBytes } from '../format';
import LockSettings from '../components/LockSettings';
import TopBar from '../components/TopBar';
import { useAuth } from '../AuthContext';
import { Api } from '../api';
import { useShell } from '../components/shell';
import { useOnline } from '../hooks';
import { API_ORIGIN } from '../config';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import { AccessTokens, AiSetup, AppDetail, ConnectedApps } from '../components/AiSettings';
import ViewSidebarOutlined from '@mui/icons-material/ViewSidebarOutlined';
import RailItemsPicker from '../components/RailSettings';
import { railSummary, useRailItems } from '../components/navItems';
import Page from '../components/Page';
import FeatureSettings from '../modules/FeatureSettings';
import { featuresSummary } from '../modules/features';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { useLoad } from '../useReset';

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

// A settings sub-page: full screen on phones, a dialog on larger screens.
function PublicNotebooks({ open, user, online }) {
  const [edit, setEdit] = useState(null);
  const loaded = useLoad(open && online, () => Api.notebooks().then((r) => r.notebooks || []), []);
  const list = loaded.data || null;
  const error = open && !online ? 'Connect to the internet to see your notebooks.' : loaded.error;
  const load = loaded.reload;
  const page = `${location.origin}/u/${user?.username}`;
  return (
    <Stack spacing={1.5} sx={{ pt: 1 }}>
      <Typography variant="body2" color="text.secondary">
        To publish a label, open it from the menu and tap the globe button. Your public page lists every notebook:{' '}
        <a href={page} target="_blank" rel="noopener" style={{ color: 'inherit', overflowWrap: 'anywhere' }}>
          {page.replace(/^https?:\/\//, '')}
        </a>
      </Typography>
      {error && <Typography color="text.secondary">{error}</Typography>}
      {list && !list.length && <Typography color="text.secondary">You haven't published any notebooks yet.</Typography>}
      {list && list.length > 0 && (
        <List sx={{ mx: -3 }}>
          {list.map((nb) => (
            <Row
              key={nb.id}
              icon={<MenuBookOutlined />}
              primary={nb.title || nb.label}
              secondary={`${nb.label.split('/').join(' › ')} · ${nb.note_count} note${nb.note_count === 1 ? '' : 's'}`}
              onClick={() => setEdit(nb)}
            />
          ))}
        </List>
      )}
      <NotebookDialog open={!!edit} notebook={edit} onClose={() => setEdit(null)} onChanged={load} />
    </Stack>
  );
}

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
            <IconButton edge="start" color="inherit" aria-label="Back" onClick={onClose}>
              <ArrowBack />
            </IconButton>
            <Typography variant="h6" sx={{ ml: 1, flex: 1 }}>
              {title}
            </Typography>
          </Toolbar>
        </AppBar>
      ) : (
        <DialogTitle>{title}</DialogTitle>
      )}
      <DialogContent sx={full ? { pt: 2 } : undefined}>{children}</DialogContent>
      {(actions || !full) && (
        <DialogActions>
          <Button color="inherit" onClick={onClose}>
            {actions ? 'Cancel' : 'Close'}
          </Button>
          {actions}
        </DialogActions>
      )}
    </Dialog>
  );
}

let deferredPrompt = null;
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
  const importRef = useRef(null);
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
      if (r === 'error') toast('Could not turn on notifications. Check your connection.');
      if (r === 'denied') toast('Notifications are blocked in your browser settings');
    } else {
      await disablePush();
      setPush('off');
    }
  };

  const doExport = async () => {
    const n = await exportNotes();
    toast(`Exported ${n} note${n === 1 ? '' : 's'}`);
  };

  const doImport = async (files) => {
    try {
      const n = await importFiles([...files]);
      toast(n ? `Imported ${n} note${n === 1 ? '' : 's'}` : 'No Markdown files found');
    } catch (e) {
      toast(`Import failed: ${e.message}`);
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
      toast('Profile saved');
    } catch (e) {
      toast(e.message);
    }
  };

  const changePw = async (e) => {
    e.preventDefault();
    setPwError('');
    if (pw.next !== pw.confirm) {
      setPwError('New passwords do not match');
      return false;
    }
    try {
      await Api.updateMe({ current_password: pw.current, new_password: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      toast('Password changed. Other devices were signed out.');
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

  // 'theme' | 'account' | 'password' | 'lock' | 'editor' | 'features' | 'notebooks' | 'ai' | 'grant';
  // the avatar menu's "Manage account" opens Account directly, and a module's "turned off" page opens Features (?page=features).
  // AI pages can also be opened by link (?page=ai|apps|tokens), e.g. from the OAuth server's documentation link.
  // Connected apps and access tokens are sections of the AI apps page; old links scroll to them.
  const [linked] = useState(() => new URLSearchParams(location.search).get('page'));
  const [page, setPage] = useState(() => (['account', 'features'].includes(linked) ? linked : ['ai', 'apps', 'tokens'].includes(linked) ? 'ai' : null));
  useEffect(() => {
    if (linked !== 'apps' && linked !== 'tokens') return;
    const t = setTimeout(() => document.getElementById(linked === 'apps' ? 'ai-apps' : 'ai-tokens')?.scrollIntoView({ block: 'start' }), 600);
    return () => clearTimeout(t);
  }, [linked]);
  const close = () => setPage(null);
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
  const themeLabel = { system: 'System default', light: 'Light', dark: 'Dark' }[themePref];

  return (
    <Page header={<TopBar title="Settings" />}>
      <Box sx={{ pb: 6, maxWidth: 640, mx: 'auto' }}>
        <List disablePadding>
          <ListItemButton onClick={() => setPage('account')} sx={{ py: 2, borderRadius: 0 }} aria-label="Account">
            <ListItemAvatar>
              <Avatar sx={{ bgcolor: 'accent.main', color: 'accent.contrastText', width: 48, height: 48, mr: 1.5 }}>
                {(user?.display_name || user?.username || '?')[0].toUpperCase()}
              </Avatar>
            </ListItemAvatar>
            <ListItemText primary={user?.display_name || user?.username} secondary={`@${user?.username}${user?.is_admin ? ' · Admin' : ''}`} slotProps={{ primary: { sx: { fontWeight: 600, fontSize: 18 } } }} />
            <ChevronRight color="action" />
          </ListItemButton>

          {canInstall && (
            <Row icon={<InstallMobile />} primary="Install app" secondary="Add Cloud Notepad to your home screen. It works offline too." onClick={install} />
          )}

          <Header>General</Header>
          <Row icon={<DarkModeOutlined />} primary="Theme" secondary={themeLabel} onClick={() => setPage('theme')} />
          <Row icon={<TextFieldsRounded />} primary="Editor" secondary={editorPref === 'rich' ? 'Rich text' : 'Markdown'} onClick={() => setPage('editor')} />
          {rail && <Row icon={<ViewSidebarOutlined />} primary="Navigation rail" secondary={railSummary(railItems)} onClick={() => setPage('rail')} />}
          {user?.modules?.length > 0 && <Row icon={<ExtensionOutlined />} primary="Features" secondary={featuresSummary(user.modules)} onClick={() => setPage('features')} />}
          {editorPref !== 'rich' && <Row
            icon={<FormatColorTextOutlined />}
            primary="Format Markdown while editing"
            secondary="Dim symbols like ## and |, and make headings stand out"
            onClick={() => setMdStyling(!mdStyling)}
            end={<Switch edge="end" checked={!!mdStyling} tabIndex={-1} slotProps={{ input: { 'aria-label': 'Format Markdown while editing' } }} />}
          />}
          <Row
            icon={<PlaylistAddCheckOutlined />}
            primary="Move ticked items to the bottom"
            secondary="In checklists, group ticked items under the list"
            onClick={() => setTickedToBottom(!tickedToBottom)}
            end={<Switch edge="end" checked={!!tickedToBottom} tabIndex={-1} slotProps={{ input: { 'aria-label': 'Move ticked items to the bottom' } }} />}
          />
          <Row
            icon={<PhotoSizeSelectLargeOutlined />}
            primary="Make photos smaller before uploading"
            secondary="Much faster on mobile data. Photos stay sharp, up to 2560 px."
            onClick={() => setShrinkPhotos(!shrinkPhotos)}
            end={<Switch edge="end" checked={!!shrinkPhotos} tabIndex={-1} slotProps={{ input: { 'aria-label': 'Make photos smaller before uploading' } }} />}
          />
          <Row
            icon={<NotificationsActiveOutlined />}
            primary="Reminder notifications"
            secondary={
              push === 'denied'
                ? 'Blocked. Allow notifications for this site in your browser settings.'
                : push === 'unsupported'
                  ? "Not supported here. On iPhone, add the app to your home screen first."
                  : 'On this device'
            }
            disabled={push === 'unsupported' || push === 'denied' || !online}
            onClick={() => togglePush(push !== 'subscribed')}
            end={<Switch edge="end" checked={push === 'subscribed'} tabIndex={-1} disabled={push === 'unsupported' || push === 'denied' || !online} slotProps={{ input: { 'aria-label': 'Reminder notifications' } }} />}
          />

          <Header>Sharing</Header>
          <Row icon={<PublicOutlined />} primary="Public notebooks" secondary="Labels you've published as read-only websites" onClick={() => setPage('notebooks')} />

          <Row
            icon={<SmartToyOutlined />}
            primary="AI apps"
            secondary={
              user?.mcp_enabled
                ? `On${aiCount != null ? ` · ${aiCount} connected app${aiCount === 1 ? '' : 's'}` : ''}`
                : 'Off · let Claude and other AI apps use your notes'
            }
            onClick={() => setPage('ai')}
          />

          <Header>Security</Header>
          <Row icon={<LockOutlined />} primary="Note lock" secondary={hasPin(user) ? `${lockKind(user) === 'passphrase' ? 'Passphrase' : 'PIN'} set · locked notes are encrypted` : 'Set a PIN or passphrase to lock and encrypt notes'} onClick={() => setPage('lock')} />

          <Header>Storage and data</Header>
          <ListItem sx={{ py: 1.25, px: 2 }}>
            <ListItemIcon>
              <StorageOutlined />
            </ListItemIcon>
            <ListItemText
              primary="Storage"
              secondary={
                <>
                  {formatBytes(used)} used{quota != null ? ` of ${formatBytes(quota)}` : ' · No limit'}. Uploaded images count toward it.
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
          <Row icon={<FileDownloadOutlined />} primary="Export notes" secondary="Download all notes as Markdown files in a zip" onClick={doExport} />
          <Row icon={<FileUploadOutlined />} primary="Import notes" secondary="Add .md files or a zip of them" onClick={() => importRef.current?.click()} />
          <input
            ref={importRef}
            type="file"
            accept=".zip,.md,.markdown,.txt,application/zip,text/markdown"
            multiple
            hidden
            onChange={(e) => {
              doImport(e.target.files);
              e.target.value = '';
            }}
          />

        </List>

        <SubPage open={page === 'theme'} title="Theme" onClose={close} small>
          <RadioGroup value={themePref} onChange={(e) => { setThemePref(e.target.value); close(); }} sx={{ px: 1 }}>
            {['system', 'light', 'dark'].map((v) => (
              <FormControlLabel key={v} value={v} control={<Radio />} label={{ system: 'System default', light: 'Light', dark: 'Dark' }[v]} sx={{ minHeight: 48 }} />
            ))}
          </RadioGroup>
        </SubPage>

        <SubPage open={page === 'editor'} title="Editor" onClose={close} small>
          <RadioGroup value={editorPref} onChange={(e) => { setEditorPref(e.target.value); close(); }} sx={{ px: 1 }}>
            <FormControlLabel value="markdown" control={<Radio />} label={<EditorChoice title="Markdown" text="Type Markdown as plain text, with symbols like ## and **" />} sx={{ minHeight: 56, py: 0.5 }} />
            <FormControlLabel value="rich" control={<Radio />} label={<EditorChoice title="Rich text" text="Formatting shows as you type. Notes are still saved as Markdown." />} sx={{ minHeight: 56, py: 0.5 }} />
          </RadioGroup>
        </SubPage>

        <SubPage open={page === 'rail'} title="Navigation rail" onClose={close}>
          <RailItemsPicker user={user} />
        </SubPage>

        <SubPage open={page === 'features'} title="Features" onClose={close}>
          <FeatureSettings online={online} />
        </SubPage>

        <SubPage open={page === 'notebooks'} title="Public notebooks" onClose={close}>
          <PublicNotebooks open={page === 'notebooks'} user={user} online={online} />
        </SubPage>

        {/* One page for AI apps: the switch, how to connect, connected apps and access tokens. */}
        <SubPage
          open={page === 'ai'}
          title="AI apps"
          onClose={() => {
            close();
            Api.me().then((r) => setUser(r.user || r)).catch(() => {});
            loadAiCount();
          }}
        >
          <AiSetup open={page === 'ai'} online={online} toast={toast} />
          <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mt: 4, mb: 0.5 }} id="ai-apps">
            Connected apps
          </Typography>
          <ConnectedApps open={page === 'ai'} online={online} refresh={aiRefresh} onOpen={(g) => { setGrant(g); setPage('grant'); }} />
          <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mt: 4, mb: 0.5 }} id="ai-tokens">
            Access tokens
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

        <SubPage open={page === 'lock'} title="Note lock" onClose={close}>
          <LockSettings online={online} />
        </SubPage>

        <SubPage open={page === 'account'} title="Account" onClose={close}>
          <Stack spacing={2} sx={{ pt: 1, alignItems: 'center' }}>
            <Avatar sx={{ bgcolor: 'accent.main', color: 'accent.contrastText', width: 72, height: 72, fontSize: 32 }}>
              {(displayName || user?.username || '?')[0].toUpperCase()}
            </Avatar>
            <Typography color="text.secondary">@{user?.username}{user?.is_admin ? ' · Admin' : ''}</Typography>
          </Stack>
          <Stack spacing={2} sx={{ pt: 3 }}>
            <TextField
              label="Display name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && displayName !== (user?.display_name || '') && saveProfile()}
              slotProps={{
                input: {
                  endAdornment: displayName !== (user?.display_name || '') && (
                    <Button size="small" onClick={saveProfile} disabled={!online}>
                      Save
                    </Button>
                  ),
                },
              }}
              helperText="Shown to people you share notes with"
            />
            <TextField label="Username" value={user?.username || ''} disabled helperText="Usernames can't be changed" />
          </Stack>
          <List sx={{ mx: -3, mt: 1 }}>
            <Row icon={<PasswordOutlined />} primary="Change password" onClick={() => setPage('password')} disabled={!online} />
            <Row
              icon={<DevicesOtherOutlined />}
              primary="Sign out other devices"
              secondary="Keeps you signed in here"
              disabled={!online}
              onClick={async () => {
                try {
                  await Api.logoutAll();
                  toast('Other devices were signed out');
                } catch (e) {
                  toast(e.message || 'Could not sign out other devices');
                }
              }}
            />
            <Row icon={<LogoutOutlined />} primary="Sign out" onClick={() => onLogout()} />
            <Row icon={<DeleteForeverOutlined color="error" />} primary={<Box component="span" sx={{ color: 'error.main' }}>Delete account</Box>} onClick={() => setDelOpen(true)} disabled={!online} />
          </List>
        </SubPage>

        <SubPage
          open={page === 'password'}
          title="Change password"
          onClose={() => setPage('account')}
          actions={
            <Button type="submit" form="pw-form" variant="contained" disabled={!online}>
              Change password
            </Button>
          }
        >
          <Stack spacing={2} component="form" id="pw-form" onSubmit={async (e) => { if (await changePw(e)) setPage('account'); }} sx={{ pt: 1 }}>
            {pwError && <Alert severity="error">{pwError}</Alert>}
            <TextField label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
            <TextField label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
            <TextField label="Confirm new password" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required />
          </Stack>
        </SubPage>

        <Dialog open={delOpen} onClose={() => setDelOpen(false)} fullWidth maxWidth="xs">
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogContent>
            <Stack spacing={2}>
              <Typography color="text.secondary">This permanently deletes your account, notes and images.</Typography>
              {delError && <Alert severity="error">{delError}</Alert>}
              <TextField label="Password" type="password" value={delPw} onChange={(e) => setDelPw(e.target.value)} autoComplete="current-password" />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button color="inherit" onClick={() => setDelOpen(false)}>
              Cancel
            </Button>
            <Button color="error" variant="contained" disabled={!delPw} onClick={deleteAccount}>
              Delete account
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
