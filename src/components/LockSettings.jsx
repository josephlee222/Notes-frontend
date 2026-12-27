import { useState } from 'react';
import { Box, Button, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import { useAuth } from '../AuthContext';
import { biometricAvailable, checkSecret, clearPin, disableBiometric, enableBiometric, hasBiometric, hasPin, isUnlocked, lockKind, newerLock, relock, setPin } from '../lock';
import { isLocked, readText } from '../lockedText';
import { unlockNote } from '../lockedNotes';
import LockSecretFields from './LockSecretFields';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import LockGate, { GATE_TITLE } from './LockGate';
import { allNotes } from '../notes';
import { getSyncState, sync } from '../sync';
import { useLatest } from '../useLatest';
import { useShell } from './shell';
import { sentences, t, tn } from '../i18n';

export default function LockSettings({ online }) {
  const { user, setUser } = useAuth();
  const userRef = useLatest(user); // entering the PIN can change it: a lock from an earlier version is renewed then
  const { toast } = useShell();
  const [editing, setEditing] = useState(null); // while setting or changing it: { current }, the PIN until now
  const [kind, setKind] = useState(lockKind(user));
  const [pin, setPinVal] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [bio, setBio] = useState(hasBiometric());
  const pinSet = hasPin(user);
  const passphrase = lockKind(user) === 'passphrase';
  const [gate, setGate] = useState(null); // what waits for the PIN: { open, action(secret), bio }
  const ask = (action, bio = true) => setGate({ open: true, action, bio });
  const stopEditing = () => {
    setEditing(null);
    setPinVal('');
    setConfirm('');
    setError('');
  };
  const closeGate = () => setGate((g) => ({ ...g, open: false }));
  const needUnlock = (action) => (isUnlocked() ? action() : ask(action));
  const [removing, setRemoving] = useState(false);

  // Another device set, changed or removed it since this one last heard: go on from there. Returns whether that was it.
  const changedElsewhere = (e) => {
    const now = newerLock(userRef.current, e);
    if (!now) return false;
    setUser(now);
    stopEditing();
    toast(t('Your PIN or passphrase was changed on another device'));
    return true;
  };

  const synced = async () => {
    await sync();
    if (getSyncState().status !== 'synced') throw new Error(t("Your notes couldn't be synced. Try again when you're online."));
  };
  // Unlocks every note (none, if one of them can't be), then removes the PIN. The notes go to the server first, and it
  // says if it has any that are still locked: without the PIN they could never be opened again.
  const removePin = async () => {
    setRemoving(true);
    const unlocked = new Set();
    try {
      for (let tries = 0; ; tries++) {
        await synced();
        const notes = (await allNotes()).filter(isLocked);
        if ((await Promise.all(notes.map(readText))).includes(null)) throw new Error('Locked');
        for (const n of notes) {
          await unlockNote(n.id);
          unlocked.add(n.id);
        }
        if (notes.length) await synced();
        try {
          setUser(await clearPin(userRef.current));
          break;
        } catch (e) {
          if (e.code !== 'locked_notes' || tries > 1) throw e;
        }
      }
      setBio(false);
      const n = unlocked.size;
      if (!n) toast(passphrase ? t('Passphrase removed') : t('PIN removed'));
      else if (passphrase) toast(tn(n, 'Passphrase removed and {n} note unlocked', 'Passphrase removed and {n} notes unlocked'));
      else toast(tn(n, 'PIN removed and {n} note unlocked', 'PIN removed and {n} notes unlocked'));
    } catch (e) {
      if (changedElsewhere(e)) return;
      toast(e.message === 'Locked' ? t('A note was locked with an earlier PIN or passphrase. Open that note first.') : e.message);
    } finally {
      setRemoving(false);
    }
  };

  const save = async () => {
    const problem = checkSecret(kind, pin, confirm);
    setError(problem);
    if (problem) return;
    try {
      setUser(await setPin(user, pin, kind, editing.current));
      stopEditing();
      toast(kind === 'passphrase' ? t('Passphrase saved') : t('PIN saved'));
    } catch (e) {
      if (!changedElsewhere(e)) setError(e.message);
    }
  };

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="textSecondary">
        {sentences(
          !pinSet
            ? t('Locked notes are encrypted on your device with a key protected by your PIN or passphrase, so the server only stores them scrambled.')
            : passphrase
              ? t('Locked notes are encrypted on your device with a key protected by your passphrase, so the server only stores them scrambled.')
              : t('Locked notes are encrypted on your device with a key protected by your PIN, so the server only stores them scrambled.'),
          t("If you forget it, locked notes can't be recovered. Pictures and files in locked notes are not encrypted."),
        )}
      </Typography>
      {editing ? (
        <Stack spacing={1.5}>
          <LockSecretFields kind={kind} setKind={setKind} secret={pin} setSecret={setPinVal} confirm={confirm} setConfirm={setConfirm} error={error} clearError={() => setError('')} onEnter={save} autoFocus />
          <Stack direction="row" spacing={1}>
            <Button variant="contained" onClick={save}>
              {kind === 'passphrase' ? t('Save passphrase') : t('Save PIN')}
            </Button>
            <Button color="inherit" onClick={stopEditing}>
              {t('Cancel')}
            </Button>
          </Stack>
        </Stack>
      ) : (
        <Box>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            {/* Changing it takes the current one: the key it protects goes under the new one (setPin). */}
            <Button
              variant="contained"
              onClick={() => (pinSet ? ask((current) => setEditing({ current }), false) : setEditing({}))}
              disabled={!online || removing}
            >
              {!pinSet ? t('Set a PIN or passphrase') : passphrase ? t('Change passphrase') : t('Change PIN')}
            </Button>
            {pinSet && (
              <Button
                color="inherit"
                disabled={!online || removing}
                onClick={() => needUnlock(removePin)}
              >
                {passphrase ? t('Remove passphrase') : t('Remove PIN')}
              </Button>
            )}
            {pinSet && isUnlocked() && (
              <Button
                color="inherit"
                onClick={() => {
                  relock();
                  toast(t('Locked notes are locked again'));
                }}
              >
                {t('Lock now')}
              </Button>
            )}
          </Stack>
          {!online && (
            <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1.5 }}>
              {t('Connect to the internet to set a PIN or passphrase')}
            </Typography>
          )}
        </Box>
      )}
      {pinSet && biometricAvailable() && (
        <FormControlLabel
          control={
            <Switch
              checked={bio}
              onChange={async (e) => {
                if (e.target.checked) {
                  if (!isUnlocked()) {
                    ask(() => toast(t('Unlocked. Turn the switch on again to finish.')));
                    return;
                  }
                  try {
                    await enableBiometric(user);
                    setBio(true);
                    toast(t('Fingerprint unlock is on for this device'));
                  } catch (err) {
                    toast(err.message || t('Could not set up fingerprint unlock'));
                  }
                } else {
                  await disableBiometric();
                  setBio(false);
                }
              }}
            />
          }
          label={t('Unlock with fingerprint or face on this device')}
        />
      )}
      <Dialog open={!!gate?.open} onClose={closeGate} aria-labelledby={GATE_TITLE}>
        <LockGate
          title={passphrase ? t('Enter your passphrase') : t('Enter your PIN')}
          bio={gate?.bio}
          onUnlock={(secret) => {
            closeGate();
            gate.action(secret);
          }}
        />
        <DialogActions>
          <Button color="inherit" onClick={closeGate}>
            {t('Cancel')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

/** Set a first PIN in place (used when locking a note before a PIN exists). Calls onDone after the PIN is saved, and
 *  onExists when there turns out to be one already, set on another device: that opens the notes locked there. */
export function SetPinDialog({ open, onClose, onDone, onExists }) {
  const { user, setUser } = useAuth();
  const [kind, setKind] = useState('pin');
  const [pin, setPinVal] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { toast } = useShell();
  const reset = () => {
    setPinVal('');
    setConfirm('');
    setError('');
  };
  const save = async () => {
    const problem = checkSecret(kind, pin, confirm);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const u = await setPin(user, pin, kind);
      setUser(u);
      reset();
      onDone?.(u);
    } catch (e) {
      const now = newerLock(user, e);
      if (now) setUser(now);
      if (now?.lock) {
        reset();
        toast(t('You already have a PIN or passphrase, set on another device'));
        onExists?.();
        return;
      }
      setError(navigator.onLine ? e.message : t('Connect to the internet to set a PIN or passphrase'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle>{t('Choose how to unlock locked notes')}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 0.5 }}>
          <Typography variant="body2" color="textSecondary">
            {t("Locked notes are encrypted with a key protected by what you choose here. If you forget it, locked notes can't be recovered.")}
          </Typography>
          <LockSecretFields kind={kind} setKind={setKind} secret={pin} setSecret={setPinVal} confirm={confirm} setConfirm={setConfirm} error={error} clearError={() => setError('')} onEnter={save} autoFocus />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button
          color="inherit"
          onClick={() => {
            reset();
            onClose();
          }}
        >
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={save} disabled={busy}>
          {t('Save and lock')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
