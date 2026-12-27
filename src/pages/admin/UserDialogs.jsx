import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Box, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import { Api } from '../../api';
import { useAuth } from '../../AuthContext';
import { useShell } from '../../components/shell';
import { SwitchRow } from '../../components/SwitchRow';
import { NAME_MAX } from '../../config';
import { formatBytes } from '../../format';
import { t } from '../../i18n';
import ConfirmDialog from './ConfirmDialog';
import { quotaFields, quotaOf } from './quota';

// The windows of Admin › Users. Each stays open, with the reason in it, until the server has accepted what was asked.
//   user, open, onClose   whom it is about (kept while it closes)
//   onDone()              the list has news: it worked, or somebody else has deleted the account meanwhile

/** How much someone's files may take: a number of megabytes, or no limit. value: { none, mb } (quota.js). */
function QuotaFields({ value, onChange, wrong, helper, autoFocus }) {
  const input = useRef(null);
  const bad = wrong && quotaOf(value) === undefined;
  const setNone = (none) => {
    flushSync(() => onChange({ ...value, none }));
    if (!none) input.current?.focus(); // a number is needed now
  };
  return (
    <div>
      {/* Text, not type="number": there the browser hands over nothing at all for "1e" or "5 MB". */}
      <TextField
        fullWidth
        label={t('Storage quota')}
        value={value.none ? '' : value.mb}
        disabled={value.none}
        onChange={(e) => onChange({ ...value, mb: e.target.value })}
        error={bad}
        helperText={bad ? t('Enter a number, like 500.') : helper}
        inputRef={input}
        autoFocus={autoFocus && !value.none}
        autoComplete="off"
        slotProps={{ htmlInput: { inputMode: 'decimal' }, input: { endAdornment: <InputAdornment position="end">MB</InputAdornment> } }}
      />
      <SwitchRow title={t('No storage limit')} checked={value.none} onChange={setNone} />
    </div>
  );
}

export function QuotaDialog({ user, open, onClose, onDone }) {
  const { toast } = useShell();
  const [quota, setQuota] = useState(() => quotaFields(user.storage_quota));
  const [wrong, setWrong] = useState(false);
  const save = async () => {
    const storage_quota = quotaOf(quota);
    if (storage_quota === undefined) {
      setWrong(true);
      return false;
    }
    await Api.updateUser(user.id, { storage_quota });
    toast(t('Quota updated'));
    onDone();
    return true;
  };
  return (
    <ConfirmDialog open={open} onClose={onClose} onGone={onDone} title={t('Storage quota for @{name}', { name: user.username })} action={t('Save')} run={save}>
      <Box sx={{ pt: 1 }}>
        <QuotaFields value={quota} onChange={setQuota} wrong={wrong} helper={t('Currently using {used}.', { used: formatBytes(user.storage_used || 0) })} autoFocus />
      </Box>
    </ConfirmDialog>
  );
}

export function PasswordDialog({ user, open, onClose, onDone }) {
  const { user: me } = useAuth();
  const { toast } = useShell();
  const [password, setPassword] = useState('');
  const save = async () => {
    await Api.updateUser(user.id, { password });
    toast(t('Password updated'));
    onDone();
  };
  return (
    <ConfirmDialog open={open} onClose={onClose} onGone={onDone} title={t('Reset password for @{name}', { name: user.username })} action={t('Save')} disabled={!password} run={save}>
      <TextField
        sx={{ mt: 1 }}
        fullWidth
        label={t('New password')}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="new-password"
        helperText={user.id === me.id ? t('This signs you out on all devices, this one too.') : t('This signs @{name} out on all devices.', { name: user.username })}
        autoFocus
      />
    </ConfirmDialog>
  );
}

/** Giving someone admin rights, or taking them away. */
export function RightsDialog({ user, open, onClose, onDone }) {
  const { toast } = useShell();
  const give = !user.is_admin;
  const save = async () => {
    await Api.updateUser(user.id, { is_admin: give });
    toast(t(give ? 'Made admin' : 'Admin rights removed'));
    onDone();
  };
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onGone={onDone}
      title={give ? t('Make @{name} an admin?', { name: user.username }) : t("Take away @{name}'s admin rights?", { name: user.username })}
      action={t(give ? 'Make admin' : 'Remove admin rights')}
      run={save}
    >
      <Typography color="textSecondary">
        {give
          ? t('Admins can add and delete accounts, reset passwords, and choose the features and modules for everyone.')
          : t('Their account and notes stay as they are.')}
      </Typography>
    </ConfirmDialog>
  );
}

export function DeleteDialog({ user, open, onClose, onDone }) {
  const { toast } = useShell();
  const remove = async () => {
    await Api.deleteUser(user.id);
    toast(t('User deleted'));
    onDone();
  };
  return (
    <ConfirmDialog open={open} onClose={onClose} onGone={onDone} title={t('Delete @{name}?', { name: user.username })} action={t('Delete')} color="error" run={remove}>
      <Typography color="textSecondary">{t('This permanently deletes the account and all of its notes.')}</Typography>
    </ConfirmDialog>
  );
}

export function CreateDialog({ open, onClose, onDone }) {
  const { toast } = useShell();
  const [form, setForm] = useState({ username: '', display_name: '', password: '', is_admin: false });
  const [quota, setQuota] = useState({ none: false, mb: '100' });
  const [wrong, setWrong] = useState(false);
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const create = async () => {
    const storage_quota = quotaOf(quota);
    if (storage_quota === undefined) {
      setWrong(true);
      return false;
    }
    await Api.createUser({ ...form, display_name: form.display_name || undefined, storage_quota });
    toast(t('User created'));
    onDone();
    return true;
  };
  return (
    <ConfirmDialog open={open} onClose={onClose} title={t('Create user')} action={t('Create')} disabled={!form.username.trim() || !form.password} run={create}>
      <Stack spacing={2} sx={{ pt: 1 }}>
        <TextField label={t('Username')} required {...field('username')} autoComplete="off" autoFocus />
        <TextField label={t('Display name')} {...field('display_name')} autoComplete="off" slotProps={{ htmlInput: { maxLength: NAME_MAX } }} />
        <TextField label={t('Password')} type="password" required {...field('password')} autoComplete="new-password" />
        <QuotaFields value={quota} onChange={setQuota} wrong={wrong} />
        <SwitchRow title={t('Administrator')} checked={form.is_admin} onChange={(is_admin) => setForm({ ...form, is_admin })} />
      </Stack>
    </ConfirmDialog>
  );
}
