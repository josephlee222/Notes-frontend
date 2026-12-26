import { useEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, Stack, TextField, Typography } from '@mui/material';
import LockOutlined from '@mui/icons-material/LockOutlined';
import Fingerprint from '@mui/icons-material/Fingerprint';
import BackspaceOutlined from '@mui/icons-material/BackspaceOutlined';
import { hasBiometric, hasOldPin, hasPin, lockKind, oldLockKind, unlockOld, unlockWithBiometric, unlockWithPin } from '../lock';
import { openWaiting } from '../lockedNotes';
import { MODULES_STALE } from '../api';
import { isEnter } from '../keys';
import { useAuth } from '../AuthContext';
import { useWindowListener } from '../useLatest';
import { t, tn } from '../i18n';

// So the whole number pad shows on a small phone too.
const SHORT = '@media (max-height: 700px)';
const KEY = { width: 'var(--key)', height: 'var(--key)' };

/** The heading's id, for a dialog around it. */
// eslint-disable-next-line react-refresh/only-export-components
export const GATE_TITLE = 'lock-gate-title';

/** Asks for the PIN or passphrase (or a fingerprint, unless bio is false) and unlocks.
 *  old: for a note that was locked with an earlier one than the account has now. waiting: text typed here goes in then.
 *  onUnlock(secret): unlocked; secret is undefined after a fingerprint. It may resolve to false: that didn't open it. */
export default function LockGate({ onUnlock, title, old = false, waiting = false, bio: bioAllowed = true }) {
  const { user, setUser } = useAuth();
  const kind = old ? oldLockKind(user) : lockKind(user);
  const heading = title || (old ? t('This note was locked with an earlier PIN or passphrase') : t('This note is locked'));
  const note = old ? t('Enter the one it was locked with. You only have to do this once.') : waiting ? t('What you typed is kept on this device and goes into the note when you unlock it.') : '';
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [down, setDown] = useState(null); // the key pressed on a keyboard, shown as pressed on the pad
  const field = useRef(null);
  const typed = useRef('');
  const opened = useRef(false);
  const bio = bioAllowed && !old && hasBiometric();

  const type = (next) => {
    typed.current = next;
    setPin(next);
    setError('');
  };
  const wrong = () => {
    type('');
    setError(kind === 'passphrase' ? t('Wrong passphrase') : t('Wrong PIN'));
    field.current?.focus();
    setShake(true);
    setTimeout(() => setShake(false), 400);
  };
  // Resolves to whether secret is right. A PIN is tried while it is typed, so several tries can be under way.
  const attempt = async (secret) => {
    const now = old ? (await unlockOld(user, secret)) && user : await unlockWithPin(user, secret);
    if (!now || opened.current) return !!now;
    opened.current = true;
    if (now !== user) setUser(now);
    if ((await onUnlock(secret)) === false) {
      opened.current = false;
      return false;
    }
    openWaiting();
    return true;
  };

  const tryBio = () =>
    unlockWithBiometric(user).then(
      (ok) => {
        if (!ok) setError(t('Enter your PIN or passphrase once to use your fingerprint or face again'));
        else if (!opened.current) {
          opened.current = true;
          onUnlock();
          openWaiting();
        }
      },
      () => {}, // cancelled
    );
  useEffect(() => {
    window.dispatchEvent(new Event(MODULES_STALE)); // the PIN may have been set or changed on another device just now
    if (bio) tryBio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async () => {
    try {
      if (!(await attempt(typed.current))) wrong();
    } catch {
      setError(t('Connect to the internet once to finish setting up encryption'));
    }
  };
  const press = (d) => {
    const next = (typed.current + d).slice(0, 8);
    type(next);
    if (next.length >= 4 && (old || user?.lock?.v === 2)) attempt(next).catch(() => {});
  };
  const erase = () => type(typed.current.slice(0, -1));

  // The number pad works from a keyboard too.
  const pad = kind === 'pin' && (old || hasPin(user));
  useWindowListener('keydown', (e) => {
    if (!pad || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, [contenteditable="true"]')) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') erase();
    else if (isEnter(e) && typed.current.length >= 4 && !e.target.closest?.('button')) submit();
    else return;
    e.preventDefault();
    setDown(e.key);
  });
  useWindowListener('keyup', () => setDown(null));

  if (!hasPin(user) && !(old && hasOldPin(user)))
    return (
      <Stack sx={{ alignItems: 'center', mt: 8, px: 3, textAlign: 'center' }} spacing={2}>
        <LockOutlined sx={{ fontSize: 56, color: 'primary.main' }} />
        <Typography>{heading}</Typography>
        <Typography variant="body2" color="textSecondary">
          {t('Set a PIN or passphrase in Settings to unlock notes on this device.')}
        </Typography>
      </Stack>
    );

  const head = (
    <>
      <LockOutlined sx={{ fontSize: 48, color: 'primary.main' }} />
      <Typography id={GATE_TITLE} variant="h6" sx={{ textAlign: 'center' }}>
        {heading}
      </Typography>
      {note && (
        <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center', textWrap: 'balance', maxWidth: 360 }}>
          {note}
        </Typography>
      )}
    </>
  );

  if (kind === 'passphrase')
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
        {head}
        <TextField
          label={t('Passphrase')}
          type="password"
          autoFocus
          fullWidth
          value={pin}
          onChange={(e) => type(e.target.value)}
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
    <Stack sx={{ alignItems: 'center', mt: 5, px: 3, gap: 2.5, '--key': '72px', [SHORT]: { mt: 1, gap: 1.25, '--key': '56px' } }}>
      {head}
      <Box
        sx={{
          display: 'flex',
          gap: 1.5,
          height: 16,
          animation: shake ? 'pin-shake 300ms' : 'none',
          '@keyframes pin-shake': { '25%': { transform: 'translateX(-8px)' }, '75%': { transform: 'translateX(8px)' } },
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
        }}
        role="img"
        aria-label={tn(pin.length, '{n} digit entered', '{n} digits entered')}
      >
        {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
          <Box key={i} sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: i < pin.length ? 'primary.main' : 'action.disabled' }} />
        ))}
      </Box>
      <Typography variant="body2" color="error" role="status" sx={{ minHeight: 20, textAlign: 'center' }}>
        {error}
      </Typography>
      {/* A click doesn't take the focus along, so Enter afterwards unlocks instead of pressing that digit again. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, var(--key))', gap: 1.5, [SHORT]: { gap: 1 } }} onMouseDown={(e) => e.preventDefault()}>
        {keys.map((k) =>
          k === 'bio' ? (
            <IconButton key={k} aria-label={t('Unlock with fingerprint')} onClick={tryBio} disabled={!bio} sx={KEY}>
              {bio && <Fingerprint fontSize="large" />}
            </IconButton>
          ) : k === 'del' ? (
            <IconButton key={k} aria-label={t('Delete digit')} onClick={erase} sx={{ ...KEY, bgcolor: down === 'Backspace' ? 'action.selected' : undefined }}>
              <BackspaceOutlined />
            </IconButton>
          ) : (
            <Button
              key={k}
              onClick={() => press(k)}
              variant="outlined"
              color="inherit"
              sx={{ ...KEY, borderRadius: '50%', fontSize: 24, p: 0, minWidth: 0, bgcolor: down === k ? 'action.selected' : undefined }}
            >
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
