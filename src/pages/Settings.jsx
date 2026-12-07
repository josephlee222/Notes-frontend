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
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import FormatColorTextOutlined from '@mui/icons-material/FormatColorTextOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import StorageOutlined from '@mui/icons-material/StorageOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import PasswordOutlined from '@mui/icons-material/PasswordOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import DeleteForeverOutlined from '@mui/icons-material/DeleteForeverOutlined';
import { usePref } from '../prefs';
import { hasPin } from '../lock';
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
import { API_BASE } from '../config';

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
function SubPage({ open, title, onClose, children, actions, small }) {
  const phone = useMediaQuery('(max-width:599px)');
  const full = phone && !small;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" fullScreen={full}>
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
  const { toast } = useShell();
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
  const [openIn, setOpenIn] = usePref('openIn');
  const [mdStyling, setMdStyling] = usePref('mdStyling');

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
      toast('Password changed');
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

  const [page, setPage] = useState(null); // 'theme' | 'profile' | 'password' | 'lock' | 'openIn'
  const close = () => setPage(null);
  const themeLabel = { system: 'System default', light: 'Light', dark: 'Dark' }[themePref];

  return (
    <>
      <TopBar title="Settings" />
      <Box sx={{ pb: 6, maxWidth: 640, mx: 'auto' }}>
        <List disablePadding>
          <ListItemButton onClick={() => setPage('profile')} sx={{ py: 2, borderRadius: 0 }}>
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
          <Row icon={<EditNoteOutlined />} primary="Open notes in" secondary={openIn === 'preview' ? 'Reading view' : 'Editing'} onClick={() => setPage('openIn')} />
          <Row
            icon={<FormatColorTextOutlined />}
            primary="Format Markdown while editing"
            secondary="Dim symbols like ## and |, and make headings stand out"
            onClick={() => setMdStyling(!mdStyling)}
            end={<Switch edge="end" checked={!!mdStyling} tabIndex={-1} slotProps={{ input: { 'aria-label': 'Format Markdown while editing' } }} />}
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

          <Header>Security</Header>
          <Row icon={<LockOutlined />} primary="Note lock" secondary={hasPin(user) ? 'PIN set · locked notes are encrypted' : 'Set a PIN to lock and encrypt notes'} onClick={() => setPage('lock')} />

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

          <Header>Account</Header>
          <Row icon={<PersonOutlined />} primary="Profile" secondary="Display name" onClick={() => setPage('profile')} />
          <Row icon={<PasswordOutlined />} primary="Change password" onClick={() => setPage('password')} disabled={!online} />
          <Row icon={<LogoutOutlined />} primary="Sign out" onClick={() => onLogout()} />
          <Row icon={<DeleteForeverOutlined color="error" />} primary={<Box component="span" sx={{ color: 'error.main' }}>Delete account</Box>} onClick={() => setDelOpen(true)} disabled={!online} />
        </List>

        <SubPage open={page === 'theme'} title="Theme" onClose={close} small>
          <RadioGroup value={themePref} onChange={(e) => { setThemePref(e.target.value); close(); }} sx={{ px: 1 }}>
            {['system', 'light', 'dark'].map((v) => (
              <FormControlLabel key={v} value={v} control={<Radio />} label={{ system: 'System default', light: 'Light', dark: 'Dark' }[v]} sx={{ minHeight: 48 }} />
            ))}
          </RadioGroup>
        </SubPage>

        <SubPage open={page === 'openIn'} title="Open notes in" onClose={close} small>
          <RadioGroup value={openIn} onChange={(e) => { setOpenIn(e.target.value); close(); }} sx={{ px: 1 }}>
            <FormControlLabel value="edit" control={<Radio />} label="Editing, ready to type" sx={{ minHeight: 48 }} />
            <FormControlLabel value="preview" control={<Radio />} label="Reading view (tap text to edit)" sx={{ minHeight: 48 }} />
          </RadioGroup>
        </SubPage>

        <SubPage open={page === 'lock'} title="Note lock" onClose={close}>
          <LockSettings online={online} />
        </SubPage>

        <SubPage
          open={page === 'profile'}
          title="Profile"
          onClose={close}
          actions={
            <Button variant="contained" onClick={async () => { await saveProfile(); close(); }} disabled={!online}>
              Save
            </Button>
          }
        >
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField label="Username" value={user?.username || ''} disabled />
            <TextField label="Display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </Stack>
        </SubPage>

        <SubPage
          open={page === 'password'}
          title="Change password"
          onClose={close}
          actions={
            <Button type="submit" form="pw-form" variant="contained" disabled={!online}>
              Change password
            </Button>
          }
        >
          <Stack spacing={2} component="form" id="pw-form" onSubmit={async (e) => { if (await changePw(e)) close(); }} sx={{ pt: 1 }}>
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
          Cloud Notepad · API {API_BASE}
        </Typography>
      </Box>
    </>
  );
}
