import { useEffect, useState } from 'react';
import { Alert, Box, Button, Paper, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import { NOT_NOW, useAuth } from '../AuthContext';
import { Api } from '../api';
import { LanguageButton } from '../components/LanguagePicker';
import { NAME_MAX } from '../config';
import { t } from '../i18n';

// Another language draws the app anew. What was typed stays, but never the passwords.
const EMPTY = { mode: 'login', username: '', display_name: '' };
let typed = EMPTY;

export default function Login({ reason }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState(typed.mode);
  const [allowReg, setAllowReg] = useState(true);
  const [form, setForm] = useState({ username: typed.username, password: '', confirm: '', display_name: typed.display_name });
  const [error, setError] = useState('');
  const [expired] = useState(() => sessionStorage.getItem('notes.sessionExpired') === '1');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Api.config()
      .then((c) => setAllowReg(c?.allow_registration !== false))
      .catch(() => {});
  }, []);

  useEffect(() => {
    typed = { mode, username: form.username, display_name: form.display_name };
  }, [mode, form]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (mode === 'register' && form.password !== form.confirm) {
      setError(t('Passwords do not match'));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') await login(form.username.trim(), form.password);
      else await register(form.username.trim(), form.password, form.display_name.trim() || undefined);
      typed = EMPTY;
    } catch (err) {
      if (err !== NOT_NOW) setError(err.status === 0 ? t('You are offline. Connect to the internet to sign in.') : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box
      component="main"
      sx={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1.5,
        p: 2,
        background: (theme) =>
          theme.palette.mode === 'dark' ? 'linear-gradient(180deg,#2b2b2b,#1c1c1c)' : 'linear-gradient(180deg,#e0e0e0,#f5f5f5)',
      }}
    >
      <Paper sx={{ p: 3, width: '100%', maxWidth: 400, borderRadius: '28px' }} elevation={0}>
        <Stack spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
          <Box sx={{ bgcolor: 'accent.main', color: 'accent.contrastText', borderRadius: '20px', p: 1.5, display: 'flex' }}>
            <EditNoteRounded fontSize="large" />
          </Box>
          <Typography component="h1" sx={{ fontWeight: 600 }} variant="h5">
            Cloud Notepad
          </Typography>
          <Typography variant="body2" color={reason ? 'textPrimary' : 'textSecondary'} sx={{ textAlign: 'center', textWrap: 'balance' }}>
            {reason || t('Your notes, everywhere. Even offline.')}
          </Typography>
        </Stack>
        {allowReg && (
          <Tabs value={mode} onChange={(_, v) => (setMode(v), setError(''))} variant="fullWidth" sx={{ mb: 2 }}>
            <Tab value="login" label={t('Sign in')} />
            <Tab value="register" label={t('Create account')} />
          </Tabs>
        )}
        <Box component="form" onSubmit={submit}>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            {!error && expired && mode === 'login' && (
              <Alert severity="info">{t('You were signed out, for example after a password change on another device. Sign in again; notes on this device are kept.')}</Alert>
            )}
            <TextField label={t('Username')} value={form.username} onChange={set('username')} autoComplete="username" required autoFocus />
            {mode === 'register' && (
              <TextField label={t('Display name (optional)')} value={form.display_name} onChange={set('display_name')} slotProps={{ htmlInput: { maxLength: NAME_MAX } }} />
            )}
            <TextField
              label={t('Password')}
              type="password"
              value={form.password}
              onChange={set('password')}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
            {mode === 'register' && (
              <TextField label={t('Confirm password')} type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" required />
            )}
            <Button type="submit" variant="contained" size="large" disabled={busy}>
              {busy ? t('Please wait…') : mode === 'login' ? t('Sign in') : t('Create account')}
            </Button>
            {mode === 'login' && (
              <Typography variant="body2" color="textSecondary" align="center">
                {t('Forgot your password? Ask your admin to reset it.')}
              </Typography>
            )}
          </Stack>
        </Box>
      </Paper>
      <LanguageButton onError={setError} />
    </Box>
  );
}
