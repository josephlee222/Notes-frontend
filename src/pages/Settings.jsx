import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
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

function Section({ title, children }) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '16px' }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
        {title}
      </Typography>
      {children}
    </Paper>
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
      return;
    }
    try {
      await Api.updateMe({ current_password: pw.current, new_password: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      toast('Password changed');
    } catch (err) {
      setPwError(err.message);
    }
  };

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    setCanInstall(false);
  };

  return (
    <>
      <TopBar title="Settings" />
      <Stack spacing={2} sx={{ p: 2, pb: 6, maxWidth: 640, mx: 'auto' }}>
        <Section title="Appearance">
          <ToggleButtonGroup
            exclusive
            fullWidth
            value={themePref}
            onChange={(_, v) => v && setThemePref(v)}
            color="primary"
          >
            <ToggleButton value="system">System</ToggleButton>
            <ToggleButton value="light">Light</ToggleButton>
            <ToggleButton value="dark">Dark</ToggleButton>
          </ToggleButtonGroup>
        </Section>

        {canInstall && (
          <Section title="Install app">
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Add Cloud Notepad to your home screen. It works offline too.
            </Typography>
            <Button variant="contained" startIcon={<InstallMobile />} onClick={install}>
              Install
            </Button>
          </Section>
        )}

        <Section title="Notifications">
          <FormControlLabel
            control={
              <Switch
                checked={push === 'subscribed'}
                disabled={push === 'unsupported' || push === 'denied' || !online}
                onChange={(e) => togglePush(e.target.checked)}
              />
            }
            label={
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <NotificationsActiveOutlined fontSize="small" />
                <span>Reminder notifications on this device</span>
              </Stack>
            }
          />
          {push === 'denied' && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Notifications are blocked. Allow them for this site in your browser settings.
            </Typography>
          )}
          {push === 'unsupported' && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              This browser doesn't support push notifications. On iPhone, add the app to your home screen first.
            </Typography>
          )}
        </Section>

        <Section title="Note lock">
          <LockSettings online={online} />
        </Section>

        <Section title="Storage">
          <Typography variant="body2" sx={{ mb: 1 }}>
            {formatBytes(used)} used{quota != null ? ` of ${formatBytes(quota)}` : ' · no limit'}
          </Typography>
          {quota != null && (
            <LinearProgress
              variant="determinate"
              value={Math.min(100, (used / Math.max(quota, 1)) * 100)}
              color={used / quota > 0.9 ? 'error' : 'primary'}
              sx={{ height: 8, borderRadius: '4px' }}
            />
          )}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            Uploaded images count toward your storage.
          </Typography>
        </Section>

        <Section title="Backup">
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Export all notes as Markdown files in a zip, or import .md files or a zip.
          </Typography>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <Button variant="contained" startIcon={<FileDownloadOutlined />} onClick={doExport}>
              Export
            </Button>
            <Button variant="outlined" color="inherit" startIcon={<FileUploadOutlined />} onClick={() => importRef.current?.click()}>
              Import
            </Button>
          </Stack>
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
        </Section>

        <Section title="Profile">
          <Stack spacing={2}>
            <TextField label="Username" value={user?.username || ''} disabled />
            <TextField label="Display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            <Box>
              <Button variant="contained" onClick={saveProfile} disabled={!online}>
                Save
              </Button>
            </Box>
          </Stack>
        </Section>

        <Section title="Change password">
          <Stack spacing={2} component="form" onSubmit={changePw}>
            {pwError && <Alert severity="error">{pwError}</Alert>}
            <TextField label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
            <TextField label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
            <TextField label="Confirm new password" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required />
            <Box>
              <Button type="submit" variant="contained" disabled={!online}>
                Change password
              </Button>
            </Box>
          </Stack>
        </Section>

        <Section title="Account">
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <Button variant="outlined" color="inherit" onClick={() => onLogout()}>
              Sign out
            </Button>
            <Button color="error" onClick={() => setDelOpen(true)} disabled={!online}>
              Delete account
            </Button>
          </Stack>
        </Section>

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

        <Typography variant="caption" color="text.disabled" align="center">
          Cloud Notepad · API {API_BASE}
        </Typography>
      </Stack>
    </>
  );
}
