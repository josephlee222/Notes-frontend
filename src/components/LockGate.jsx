import { useEffect, useState } from 'react';
import { Box, Button, IconButton, Stack, Typography } from '@mui/material';
import LockOutlined from '@mui/icons-material/LockOutlined';
import Fingerprint from '@mui/icons-material/Fingerprint';
import BackspaceOutlined from '@mui/icons-material/BackspaceOutlined';
import { hasBiometric, hasPin, unlockWithBiometric, unlockWithPin } from '../lock';
import { migrateLockedNotes } from '../notes';
import { useAuth } from '../AuthContext';

export default function LockGate({ onUnlock, title = 'This note is locked' }) {
  const { user, setUser } = useAuth();
  const done = () => {
    migrateLockedNotes().catch(() => {});
    onUnlock();
  };
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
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
      setError('Connect to the internet once to finish setting up encryption');
      return;
    }
    if (u) {
      setUser(u);
      done();
    } else {
      setError('Wrong PIN');
      setPin('');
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
          Set a PIN in Settings to unlock notes on this device.
        </Typography>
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
        aria-label={`${pin.length} digits entered`}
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
            <IconButton key={k} aria-label="Unlock with fingerprint" onClick={tryBio} disabled={!bio} sx={{ width: 72, height: 72 }}>
              {bio && <Fingerprint fontSize="large" />}
            </IconButton>
          ) : k === 'del' ? (
            <IconButton key={k} aria-label="Delete digit" onClick={() => setPin(pin.slice(0, -1))} sx={{ width: 72, height: 72 }}>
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
        Unlock
      </Button>
    </Stack>
  );
}
