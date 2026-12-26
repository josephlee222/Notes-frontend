import { useState } from 'react';
import { Box, Button, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import { useAuth } from '../AuthContext';
import { biometricAvailable, checkSecret, clearPin, decryptNote, disableBiometric, enableBiometric, hasBiometric, hasPin, isUnlocked, lockKind, relock, setPin } from '../lock';
import LockSecretFields from './LockSecretFields';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import LockGate from './LockGate';
import { allNotes, updateNote } from '../notes';
import { useShell } from './shell';
import { sentences, t, tn } from '../i18n';

export default function LockSettings({ online }) {
  const { user, setUser } = useAuth();
  const { toast } = useShell();
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState(lockKind(user));
  const [pin, setPinVal] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [bio, setBio] = useState(hasBiometric());
  const pinSet = hasPin(user);
  const passphrase = lockKind(user) === 'passphrase';
  const [gate, setGate] = useState(null); // action waiting for unlock
  const needUnlock = (action) => (isUnlocked() ? action() : setGate(() => action));

  // Decrypt every locked note, then remove the PIN.
  const removePin = async () => {
    const notes = (await allNotes()).filter((n) => n.locked && n.permission !== 'view');
    for (const n of notes) {
      const plain = n.encrypted ? await decryptNote(n.encrypted) : { title: n.title, content: n.content };
      await updateNote(n.id, { ...plain, locked: false, encrypted: null });
    }
    setUser(await clearPin());
    setBio(false);
    if (!notes.length) toast(passphrase ? t('Passphrase removed') : t('PIN removed'));
    else if (passphrase) toast(tn(notes.length, 'Passphrase removed and {n} note unlocked', 'Passphrase removed and {n} notes unlocked'));
    else toast(tn(notes.length, 'PIN removed and {n} note unlocked', 'PIN removed and {n} notes unlocked'));
  };

  const save = async () => {
    const problem = checkSecret(kind, pin, confirm);
    setError(problem);
    if (problem) return;
    try {
      setUser(await setPin(user, pin, kind));
      setEditing(false);
      setPinVal('');
      setConfirm('');
      toast(kind === 'passphrase' ? t('Passphrase saved') : t('PIN saved'));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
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
            <Button color="inherit" onClick={() => setEditing(false)}>
              {t('Cancel')}
            </Button>
          </Stack>
        </Stack>
      ) : (
        <Box>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <Button variant="contained" onClick={() => (pinSet ? needUnlock(() => setEditing(true)) : setEditing(true))} disabled={!online}>
              {!pinSet ? t('Set a PIN or passphrase') : passphrase ? t('Change passphrase') : t('Change PIN')}
            </Button>
            {pinSet && (
              <Button
                color="inherit"
                disabled={!online}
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
                    setGate(() => () => toast(t('Unlocked. Turn the switch on again to finish.')));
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
      <Dialog open={!!gate} onClose={() => setGate(null)}>
        <LockGate
          title={passphrase ? t('Enter your passphrase') : t('Enter your PIN')}
          onUnlock={() => {
            const a = gate;
            setGate(null);
            a?.();
          }}
        />
        <DialogActions>
          <Button color="inherit" onClick={() => setGate(null)}>
            {t('Cancel')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

/** Set a first PIN in place (used when locking a note before a PIN exists). Calls onDone after the PIN is saved. */
export function SetPinDialog({ open, onClose, onDone }) {
  const { user, setUser } = useAuth();
  const [kind, setKind] = useState('pin');
  const [pin, setPinVal] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
          <Typography variant="body2" color="text.secondary">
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
