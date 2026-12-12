import { Alert, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { PASSPHRASE_MIN } from '../lock';

// Choosing what unlocks locked notes: a PIN or a passphrase, typed twice. Used in Settings and in the
// dialog that appears when a note is locked before anything is set.
export default function LockSecretFields({ kind, setKind, secret, setSecret, confirm, setConfirm, error, clearError, onEnter, autoFocus }) {
  const pin = kind === 'pin';
  const clean = (v) => (pin ? v.replace(/\D/g, '') : v);
  const input = pin ? { inputMode: 'numeric', maxLength: 8, autoComplete: 'off' } : { autoComplete: 'new-password', maxLength: 256 };
  return (
    <Stack spacing={1.5}>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={kind}
        onChange={(_, v) => {
          if (!v) return;
          setKind(v);
          clearError?.();
          setSecret('');
          setConfirm('');
        }}
        aria-label="Unlock with"
      >
        <ToggleButton value="pin">PIN</ToggleButton>
        <ToggleButton value="passphrase">Passphrase</ToggleButton>
      </ToggleButtonGroup>
      <Typography variant="body2" color="text.secondary">
        {pin
          ? "A PIN stops someone who picks up your device. It doesn't protect against someone who gets a copy of the server's data: a short PIN can be guessed in minutes. For that, use a passphrase."
          : `At least ${PASSPHRASE_MIN} characters. A few unrelated words work well, and can't be guessed even from a copy of the server's data.`}
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label={pin ? 'New PIN' : 'New passphrase'}
        type="password"
        autoFocus={autoFocus}
        value={secret}
        onChange={(e) => {
          setSecret(clean(e.target.value));
          clearError?.();
        }}
        slotProps={{ htmlInput: input }}
        helperText={pin ? '4 to 8 digits' : null}
      />
      <TextField
        label={pin ? 'Confirm PIN' : 'Confirm passphrase'}
        type="password"
        value={confirm}
        onChange={(e) => {
          setConfirm(clean(e.target.value));
          clearError?.();
        }}
        onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
        slotProps={{ htmlInput: input }}
      />
    </Stack>
  );
}
