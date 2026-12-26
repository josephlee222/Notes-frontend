import { useState } from 'react';
import {
  Portal,
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fab,
  FormControlLabel,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import PersonAddAlt1 from '@mui/icons-material/PersonAddAlt1';
import MoreVert from '@mui/icons-material/MoreVert';
import Refresh from '@mui/icons-material/Refresh';
import { Navigate } from 'react-router-dom';
import TopBar from '../components/TopBar';
import { Api } from '../api';
import { NAME_MAX } from '../config';
import { useAuth } from '../AuthContext';
import { useOnline } from '../hooks';
import { useShell } from '../components/shell';
import { formatBytes, dateOnly } from '../format';
import { t } from '../i18n';
import { initial } from '../people';
import { InputAdornment, LinearProgress, Skeleton } from '@mui/material';
import { useLoad } from '../useReset';

const emptyForm = { username: '', display_name: '', password: '', is_admin: false, quota_mb: '100' };
const toBytes = (mb) => (String(mb).trim() === '' ? null : Math.round(Number(mb) * 1024 * 1024));

export default function Admin({ embedded = false }) {
  const { user } = useAuth();
  const online = useOnline();
  const { toast } = useShell();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [menu, setMenu] = useState(null);
  const [pwUser, setPwUser] = useState(null);
  const [newPw, setNewPw] = useState('');
  const [delUser, setDelUser] = useState(null);
  const [quotaUser, setQuotaUser] = useState(null);
  const [quotaMb, setQuotaMb] = useState('');

  const loaded = useLoad(!!user?.is_admin, () => Api.listUsers().then((r) => r.users || r), [user, online], {
    onError: (e) => (e.status === 0 ? t('Managing users needs an internet connection.') : e.message),
  });
  const users = loaded.data || null;
  const { error, reload: load } = loaded;

  if (!user?.is_admin) return <Navigate to="/" replace />;

  const act = async (fn, msg) => {
    try {
      await fn();
      if (msg) toast(msg);
      load();
    } catch (e) {
      toast(e.message);
    }
  };

  const create = async (e) => {
    e.preventDefault();
    setFormError('');
    try {
      const { quota_mb, ...rest } = form;
      await Api.createUser({ ...rest, display_name: form.display_name || undefined, storage_quota: toBytes(quota_mb) });
      setCreateOpen(false);
      setForm(emptyForm);
      toast(t('User created'));
      load();
    } catch (err) {
      setFormError(err.message);
    }
  };

  const m = menu?.user;

  return (
    <>
      {!embedded && (
        <TopBar title={t('Manage users')}>
          <IconButton color="inherit" onClick={load} aria-label={t('Refresh')}>
            <Refresh />
          </IconButton>
        </TopBar>
      )}
      <Box sx={{ p: 2, pb: 12, maxWidth: 760, mx: 'auto' }}>
        {error && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {!users && !error && (
          <Paper sx={{ borderRadius: '16px', p: 2 }} variant="outlined">
            {[0, 1, 2].map((i) => (
              <Stack key={i} direction="row" spacing={2} sx={{ alignItems: 'center', py: 1 }}>
                <Skeleton variant="circular" width={40} height={40} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" sx={{ width: '40%' }} />
                  <Skeleton variant="text" sx={{ width: '65%' }} />
                </Box>
              </Stack>
            ))}
          </Paper>
        )}
        {users && (
          <Paper sx={{ borderRadius: '16px', overflow: 'hidden' }} variant="outlined">
            <List disablePadding>
              {users.map((u, i) => (
                <ListItem
                  key={u.id}
                  divider={i < users.length - 1}
                  secondaryAction={
                    <IconButton edge="end" aria-label={t('Actions for {name}', { name: u.username })} onClick={(e) => setMenu({ el: e.currentTarget, user: u })}>
                      <MoreVert />
                    </IconButton>
                  }
                >
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: u.is_admin ? 'accent.main' : 'grey.500', color: u.is_admin ? 'accent.contrastText' : '#fff' }}>
                      {initial(u.display_name || u.username)}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Stack sx={{ alignItems: 'center', flexWrap: 'wrap' }} direction="row" spacing={1}>
                        <span>{u.display_name || u.username}</span>
                        {u.is_admin && <Chip size="small" label={t('Admin')} color="primary" />}
                        {u.is_active === false && <Chip size="small" label={t('Disabled')} />}
                        {u.id === user.id && <Chip size="small" variant="outlined" label={t('You')} />}
                      </Stack>
                    }
                    secondary={
                      <>
                        {`@${u.username}${u.created_at ? ` · ${t('joined {date}', { date: dateOnly(u.created_at) })}` : ''}`}
                        <br />
                        {u.storage_quota != null
                          ? t('{used} of {quota}', { used: formatBytes(u.storage_used || 0), quota: formatBytes(u.storage_quota) })
                          : t('{used} used · No limit', { used: formatBytes(u.storage_used || 0) })}
                        {u.storage_quota != null && (
                          <LinearProgress
                            component="span"
                            variant="determinate"
                            value={Math.min(100, ((u.storage_used || 0) / Math.max(u.storage_quota, 1)) * 100)}
                            sx={{ display: 'block', mt: 0.5, maxWidth: 220, borderRadius: '4px' }}
                          />
                        )}
                      </>
                    }
                  />
                </ListItem>
              ))}
              {users.length === 0 && (
                <Typography sx={{ p: 3 }} color="text.secondary">
                  {t('No users.')}
                </Typography>
              )}
            </List>
          </Paper>
        )}
      </Box>

      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        {m && [
          <MenuItem
            key="admin"
            disabled={m.id === user.id}
            onClick={() => {
              setMenu(null);
              act(() => Api.updateUser(m.id, { is_admin: !m.is_admin }), t(m.is_admin ? 'Admin rights removed' : 'Made admin'));
            }}
          >
            {t(m.is_admin ? 'Remove admin rights' : 'Make admin')}
          </MenuItem>,
          <MenuItem
            key="active"
            disabled={m.id === user.id}
            onClick={() => {
              setMenu(null);
              const active = m.is_active === false;
              act(() => Api.updateUser(m.id, { is_active: active }), t(active ? 'User enabled' : 'User disabled'));
            }}
          >
            {t(m.is_active === false ? 'Enable account' : 'Disable account')}
          </MenuItem>,
          <MenuItem
            key="quota"
            onClick={() => {
              setMenu(null);
              setQuotaMb(m.storage_quota != null ? String(Math.round(m.storage_quota / 1048576)) : '');
              setQuotaUser(m);
            }}
          >
            {t('Set storage quota')}
          </MenuItem>,
          <MenuItem
            key="pw"
            onClick={() => {
              setMenu(null);
              setNewPw('');
              setPwUser(m);
            }}
          >
            {t('Reset password')}
          </MenuItem>,
          <MenuItem
            key="del"
            disabled={m.id === user.id}
            sx={{ color: 'error.main' }}
            onClick={() => {
              setMenu(null);
              setDelUser(m);
            }}
          >
            {t('Delete user')}
          </MenuItem>,
        ]}
      </Menu>

      <Portal>
      <Fab
        variant="extended"
        color="primary"
        disabled={!online}
        onClick={() => {
          setForm(emptyForm);
          setFormError('');
          setCreateOpen(true);
        }}
        sx={{ position: 'fixed', right: 20, bottom: 'calc(20px + env(safe-area-inset-bottom))' }}
      >
        <PersonAddAlt1 sx={{ mr: 1 }} /> {t('New user')}
      </Fab>
      </Portal>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="xs">
        <Box component="form" onSubmit={create}>
          <DialogTitle>{t('Create user')}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <TextField label={t('Username')} required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoFocus />
              <TextField label={t('Display name')} value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} slotProps={{ htmlInput: { maxLength: NAME_MAX } }} />
              <TextField
                label={t('Password')}
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="new-password"
              />
              <TextField
                label={t('Storage quota')}
                type="number"
                value={form.quota_mb}
                onChange={(e) => setForm({ ...form, quota_mb: e.target.value })}
                helperText={t('Leave empty for no limit')}
                slotProps={{ input: { endAdornment: <InputAdornment position="end">MB</InputAdornment> } }}
              />
              <FormControlLabel
                control={<Switch checked={form.is_admin} onChange={(e) => setForm({ ...form, is_admin: e.target.checked })} />}
                label={t('Administrator')}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button color="inherit" onClick={() => setCreateOpen(false)}>
              {t('Cancel')}
            </Button>
            <Button type="submit" variant="contained">
              {t('Create')}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={!!pwUser} onClose={() => setPwUser(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('Reset password for @{name}', { name: pwUser?.username || '' })}</DialogTitle>
        <DialogContent>
          <TextField
            sx={{ mt: 1 }}
            fullWidth
            label={t('New password')}
            type="password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            autoComplete="new-password"
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setPwUser(null)}>
            {t('Cancel')}
          </Button>
          <Button
            variant="contained"
            disabled={!newPw}
            onClick={() => {
              const u = pwUser;
              setPwUser(null);
              act(() => Api.updateUser(u.id, { password: newPw }), t('Password updated'));
            }}
          >
            {t('Save')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!quotaUser} onClose={() => setQuotaUser(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('Storage quota for @{name}', { name: quotaUser?.username || '' })}</DialogTitle>
        <DialogContent>
          <TextField
            sx={{ mt: 1 }}
            fullWidth
            label={t('Quota')}
            type="number"
            value={quotaMb}
            onChange={(e) => setQuotaMb(e.target.value)}
            helperText={t('Currently using {used}. Leave empty for no limit.', { used: formatBytes(quotaUser?.storage_used || 0) })}
            slotProps={{ input: { endAdornment: <InputAdornment position="end">MB</InputAdornment> } }}
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setQuotaUser(null)}>
            {t('Cancel')}
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              const u = quotaUser;
              setQuotaUser(null);
              act(() => Api.updateUser(u.id, { storage_quota: toBytes(quotaMb) }), t('Quota updated'));
            }}
          >
            {t('Save')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!delUser} onClose={() => setDelUser(null)}>
        <DialogTitle>{t('Delete @{name}?', { name: delUser?.username || '' })}</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">{t('This permanently deletes the account and all of its notes.')}</Typography>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setDelUser(null)}>
            {t('Cancel')}
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              const u = delUser;
              setDelUser(null);
              act(() => Api.deleteUser(u.id), t('User deleted'));
            }}
          >
            {t('Delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
