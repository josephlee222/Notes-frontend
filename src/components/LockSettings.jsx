import { useState } from 'react';
import { Alert, Box, Button, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { useAuth } from '../AuthContext';
import { biometricAvailable, clearPin, disableBiometric, enableBiometric, hasBiometric, hasPin, setPin } from '../lock';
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

  const save = async () => {
    setError('');
    if (!/^\d{4,8}$/.test(pin)) return setError('Use 4 to 8 digits');
    if (pin !== confirm) return setError("PINs don't match");
    try {
      setUser(await setPin(pin));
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
        Locked notes are hidden behind your PIN or fingerprint in this app. Their text is not encrypted.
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
            <Button variant="contained" onClick={() => setEditing(true)} disabled={!online}>
              {pinSet ? 'Change PIN' : 'Set a PIN'}
            </Button>
            {pinSet && (
              <Button
                color="inherit"
                disabled={!online}
                onClick={async () => {
                  setUser(await clearPin());
                  setBio(false);
                  toast('PIN removed');
                }}
              >
                Remove PIN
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
                  try {
                    await enableBiometric(user);
                    setBio(true);
                    toast('Fingerprint unlock is on for this device');
                  } catch (err) {
                    toast(err.message || 'Could not set up fingerprint unlock');
                  }
                } else {
                  disableBiometric();
                  setBio(false);
                }
              }}
            />
          }
          label="Unlock with fingerprint or face on this device"
        />
      )}
    </Stack>
  );
}
