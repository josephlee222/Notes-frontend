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
          <Button variant="outlined" color="inherit" onClick={onLogout}>
            Sign out
          </Button>
        </Section>

        <Typography variant="caption" color="text.disabled" align="center">
          Cloud Notepad · API {API_BASE}
        </Typography>
      </Stack>
    </>
  );
}
