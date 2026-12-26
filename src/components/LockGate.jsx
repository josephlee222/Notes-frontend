import { useEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, Stack, TextField, Typography } from '@mui/material';
import LockOutlined from '@mui/icons-material/LockOutlined';
import Fingerprint from '@mui/icons-material/Fingerprint';
import BackspaceOutlined from '@mui/icons-material/BackspaceOutlined';
import { hasBiometric, hasPin, lockKind, unlockWithBiometric, unlockWithPin } from '../lock';
import { migrateLockedNotes } from '../notes';
import { useAuth } from '../AuthContext';
import { t, tn } from '../i18n';

export default function LockGate({ onUnlock, title = t('This note is locked') }) {
  const { user, setUser } = useAuth();
  const done = () => {
    migrateLockedNotes().catch(() => {});
    onUnlock();
  };
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const field = useRef(null);
  const bio = hasBiometric();

  const tryBio = async () => {
    try {
      if (await unlockWithBiometric()) done();
    } catch {
      /* cancelled */
    }
  };
  useEffect(() => {
    if (bio) tryBio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const press = async (d) => {
    setError('');
    const next = (pin + d).slice(0, 8);
    setPin(next);
    if (next.length >= 4 && user?.lock?.v === 2) {
      const u = await unlockWithPin(user, next);
      if (u) {
        setUser(u);
        done();
      }
    }
  };
  const submit = async () => {
    let u = null;
    try {
      u = await unlockWithPin(user, pin);
    } catch {
      setError(t('Connect to the internet once to finish setting up encryption'));
      return;
    }
    if (u) {
      setUser(u);
      done();
    } else {
      setError(lockKind(user) === 'passphrase' ? t('Wrong passphrase') : t('Wrong PIN'));
      setPin('');
      field.current?.focus();
      setShake(true);
      setTimeout(() => setShake(false), 400);
    }
  };

  if (!hasPin(user))
    return (
      <Stack sx={{ alignItems: 'center', mt: 8, px: 3, textAlign: 'center' }} spacing={2}>
        <LockOutlined sx={{ fontSize: 56, color: 'primary.main' }} />
        <Typography>{title}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t('Set a PIN or passphrase in Settings to unlock notes on this device.')}
        </Typography>
      </Stack>
    );

  if (lockKind(user) === 'passphrase')
    return (
      <Stack
        component="form"
        sx={{ alignItems: 'center', mt: 5, px: 3, width: '100%', maxWidth: 360, mx: 'auto' }}
        spacing={2}
        onSubmit={(e) => {
          e.preventDefault();
          if (pin) submit();
        }}
      >
        <LockOutlined sx={{ fontSize: 48, color: 'primary.main' }} />
        <Typography variant="h6">{title}</Typography>
        <TextField
          label={t('Passphrase')}
          type="password"
          autoFocus
          fullWidth
          value={pin}
          onChange={(e) => {
            setError('');
            setPin(e.target.value);
          }}
          error={!!error}
          helperText={error || ' '}
          inputRef={field}
          slotProps={{ htmlInput: { autoComplete: 'current-password' } }}
          sx={{
            animation: shake ? 'pin-shake 300ms' : 'none',
            '@keyframes pin-shake': { '25%': { transform: 'translateX(-8px)' }, '75%': { transform: 'translateX(8px)' } },
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        />
        <Stack direction="row" spacing={1}>
          {bio && (
            <IconButton aria-label={t('Unlock with fingerprint')} onClick={tryBio}>
              <Fingerprint />
            </IconButton>
          )}
          <Button variant="contained" type="submit" disabled={!pin}>
            {t('Unlock')}
          </Button>
        </Stack>
      </Stack>
    );

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'];
  return (
    <Stack sx={{ alignItems: 'center', mt: 5, px: 3 }} spacing={2.5}>
      <LockOutlined sx={{ fontSize: 48, color: 'primary.main' }} />
      <Typography variant="h6">{title}</Typography>
      <Box
        sx={{
          display: 'flex',
          gap: 1.5,
          height: 16,
          animation: shake ? 'pin-shake 300ms' : 'none',
          '@keyframes pin-shake': { '25%': { transform: 'translateX(-8px)' }, '75%': { transform: 'translateX(8px)' } },
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
        }}
        aria-label={tn(pin.length, '{n} digit entered', '{n} digits entered')}
      >
        {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
          <Box key={i} sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: i < pin.length ? 'primary.main' : 'action.disabled' }} />
        ))}
      </Box>
      <Typography variant="body2" color="error" sx={{ minHeight: 20 }}>
        {error}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 72px)', gap: 1.5 }}>
        {keys.map((k) =>
          k === 'bio' ? (
            <IconButton key={k} aria-label={t('Unlock with fingerprint')} onClick={tryBio} disabled={!bio} sx={{ width: 72, height: 72 }}>
              {bio && <Fingerprint fontSize="large" />}
            </IconButton>
          ) : k === 'del' ? (
            <IconButton key={k} aria-label={t('Delete digit')} onClick={() => setPin(pin.slice(0, -1))} sx={{ width: 72, height: 72 }}>
              <BackspaceOutlined />
            </IconButton>
          ) : (
            <Button key={k} onClick={() => press(k)} variant="outlined" color="inherit" sx={{ width: 72, height: 72, borderRadius: '50%', fontSize: 24, p: 0, minWidth: 0 }}>
              {k}
            </Button>
          ),
        )}
      </Box>
      <Button variant="contained" onClick={submit} disabled={pin.length < 4}>
        {t('Unlock')}
      </Button>
    </Stack>
  );
}
