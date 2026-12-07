import { useState } from 'react';
import { Alert, Box, Button, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { useAuth } from '../AuthContext';
import { biometricAvailable, clearPin, decryptNote, disableBiometric, enableBiometric, hasBiometric, hasPin, isUnlocked, relock, setPin } from '../lock';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import LockGate from './LockGate';
import { allNotes, updateNote } from '../notes';
import { useShell } from './shell';

export default function LockSettings({ online }) {
  const { user, setUser } = useAuth();
  const { toast } = useShell();
  const [editing, setEditing] = useState(false);
  const [pin, setPinVal] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [bio, setBio] = useState(hasBiometric());
  const pinSet = hasPin(user);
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
    toast(notes.length ? `PIN removed and ${notes.length} note${notes.length > 1 ? 's' : ''} unlocked` : 'PIN removed');
  };

  const save = async () => {
    setError('');
    if (!/^\d{4,8}$/.test(pin)) return setError('Use 4 to 8 digits');
    if (pin !== confirm) return setError("PINs don't match");
    try {
      setUser(await setPin(user, pin));
      setEditing(false);
      setPinVal('');
      setConfirm('');
      toast('PIN saved');
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        Locked notes are encrypted on your device with a key protected by your PIN, so not even the server can read them. If you forget your PIN, locked
        notes can't be recovered.
      </Typography>
      {editing ? (
        <Stack spacing={1.5}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="New PIN" type="password" inputMode="numeric" value={pin} onChange={(e) => setPinVal(e.target.value.replace(/\D/g, ''))} slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 8 } }} />
          <TextField label="Confirm PIN" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ''))} slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 8 } }} />
          <Stack direction="row" spacing={1}>
            <Button variant="contained" onClick={save}>
              Save PIN
            </Button>
            <Button color="inherit" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </Stack>
        </Stack>
      ) : (
        <Box>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <Button variant="contained" onClick={() => (pinSet ? needUnlock(() => setEditing(true)) : setEditing(true))} disabled={!online}>
              {pinSet ? 'Change PIN' : 'Set a PIN'}
            </Button>
            {pinSet && (
              <Button
                color="inherit"
                disabled={!online}
                onClick={() => needUnlock(removePin)}
              >
                Remove PIN
              </Button>
            )}
            {pinSet && isUnlocked() && (
              <Button
                color="inherit"
                onClick={() => {
                  relock();
                  toast('Locked notes are locked again');
                }}
              >
                Lock now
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
                    setGate(() => () => toast('Unlocked. Turn the switch on again to finish.'));
                    return;
                  }
                  try {
                    await enableBiometric(user);
                    setBio(true);
                    toast('Fingerprint unlock is on for this device');
                  } catch (err) {
                    toast(err.message || 'Could not set up fingerprint unlock');
                  }
                } else {
                  await disableBiometric();
                  setBio(false);
                }
              }}
            />
          }
          label="Unlock with fingerprint or face on this device"
        />
      )}
      <Dialog open={!!gate} onClose={() => setGate(null)}>
        <LockGate
          title="Enter your PIN"
          onUnlock={() => {
            const a = gate;
            setGate(null);
            a?.();
          }}
        />
        <DialogActions>
          <Button color="inherit" onClick={() => setGate(null)}>
            Cancel
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

/** Set a first PIN in place (used when locking a note before a PIN exists). Calls onDone after the PIN is saved. */
export function SetPinDialog({ open, onClose, onDone }) {
  const { user, setUser } = useAuth();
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
    setError('');
    if (!/^\d{4,8}$/.test(pin)) return setError('Use 4 to 8 digits');
    if (pin !== confirm) return setError("PINs don't match");
    setBusy(true);
    try {
      const u = await setPin(user, pin);
      setUser(u);
      reset();
      onDone?.(u);
    } catch (e) {
      setError(navigator.onLine ? e.message : 'Connect to the internet to set a PIN');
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
      <DialogTitle>Set a PIN to lock notes</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 0.5 }}>
          <Typography variant="body2" color="text.secondary">
            Locked notes are encrypted with a key protected by this PIN. If you forget it, locked notes can't be recovered.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="New PIN"
            type="password"
            autoFocus
            value={pin}
            onChange={(e) => setPinVal(e.target.value.replace(/\D/g, ''))}
            slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 8 } }}
            helperText="4 to 8 digits"
          />
          <TextField
            label="Confirm PIN"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 8 } }}
          />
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
          Cancel
        </Button>
        <Button variant="contained" onClick={save} disabled={busy}>
          Set PIN and lock
        </Button>
      </DialogActions>
    </Dialog>
  );
}
