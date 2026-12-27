// What Settings asks a password for. Each form lives only as long as its window is open, so nothing typed in it stays.
import { useState } from 'react';
import { Alert, Button, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import { Api } from '../api';
import { t } from '../i18n';
import { pushEndpoint } from '../push';
import { useShell } from './shell';

/** The fields of "Change password". id: for the button that sends them, which is outside. */
export function PasswordForm({ id, onDone }) {
  const { toast } = useShell();
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setPw({ ...pw, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (pw.next !== pw.confirm) {
      setError(t('New passwords do not match'));
      return;
    }
    try {
      await Api.updateMe({ current_password: pw.current, new_password: pw.next, push_endpoint: pushEndpoint() });
      toast(t('Password changed. Other devices were signed out.'));
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <Stack spacing={2} component="form" id={id} onSubmit={submit} sx={{ pt: 1 }}>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField label={t('Current password')} type="password" autoComplete="current-password" value={pw.current} onChange={set('current')} required />
      <TextField label={t('New password')} type="password" autoComplete="new-password" value={pw.next} onChange={set('next')} required />
      <TextField label={t('Confirm new password')} type="password" autoComplete="new-password" value={pw.confirm} onChange={set('confirm')} required />
    </Stack>
  );
}

/** What is in the "Delete your account?" dialog. */
export function DeleteAccount({ onClose, onDeleted }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const remove = async () => {
    setError('');
    try {
      await Api.deleteAccount(password);
      onDeleted();
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <>
      <DialogTitle>{t('Delete your account?')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography color="textSecondary">{t('This permanently deletes your account, notes and images.')}</Typography>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label={t('Password')} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button color="error" variant="contained" disabled={!password} onClick={remove}>
          {t('Delete account')}
        </Button>
      </DialogActions>
    </>
  );
}
