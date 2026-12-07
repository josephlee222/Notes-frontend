import { useCallback, useEffect, useState } from 'react';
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
import { useAuth } from '../AuthContext';
import { useOnline } from '../hooks';
import { useShell } from '../components/shell';
import { formatBytes } from '../format';
import { InputAdornment, LinearProgress, Skeleton } from '@mui/material';

const emptyForm = { username: '', display_name: '', password: '', is_admin: false, quota_mb: '100' };
const toBytes = (mb) => (String(mb).trim() === '' ? null : Math.round(Number(mb) * 1024 * 1024));

export default function Admin({ embedded = false }) {
  const { user } = useAuth();
  const online = useOnline();
  const { toast } = useShell();
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [menu, setMenu] = useState(null);
  const [pwUser, setPwUser] = useState(null);
  const [newPw, setNewPw] = useState('');
  const [delUser, setDelUser] = useState(null);
  const [quotaUser, setQuotaUser] = useState(null);
  const [quotaMb, setQuotaMb] = useState('');

  const load = useCallback(() => {
    setError('');
    Api.listUsers()
      .then((r) => setUsers(r.users || r))
      .catch((e) => setError(e.status === 0 ? 'Managing users needs an internet connection.' : e.message));
  }, []);

  useEffect(() => {
    if (user?.is_admin) load();
  }, [load, user, online]);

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
      toast('User created');
      load();
    } catch (err) {
      setFormError(err.message);
    }
  };

  const m = menu?.user;

  return (
    <>
      {!embedded && (
        <TopBar title="Manage users">
          <IconButton color="inherit" onClick={load} aria-label="Refresh">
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
                    <IconButton edge="end" aria-label={`Actions for ${u.username}`} onClick={(e) => setMenu({ el: e.currentTarget, user: u })}>
                      <MoreVert />
                    </IconButton>
                  }
                >
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: u.is_admin ? 'accent.main' : 'grey.500', color: u.is_admin ? 'accent.contrastText' : '#fff' }}>
                      {(u.display_name || u.username || '?')[0].toUpperCase()}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Stack sx={{ alignItems: 'center', flexWrap: 'wrap' }} direction="row" spacing={1}>
                        <span>{u.display_name || u.username}</span>
                        {u.is_admin && <Chip size="small" label="Admin" color="primary" />}
                        {u.is_active === false && <Chip size="small" label="Disabled" />}
                        {u.id === user.id && <Chip size="small" variant="outlined" label="You" />}
                      </Stack>
                    }
                    secondary={
                      <>
                        {`@${u.username}${u.created_at ? ` · joined ${new Date(u.created_at).toLocaleDateString()}` : ''}`}
                        <br />
                        {u.storage_quota != null ? `${formatBytes(u.storage_used || 0)} of ${formatBytes(u.storage_quota)}` : `${formatBytes(u.storage_used || 0)} used · No limit`}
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
                  No users.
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
              act(() => Api.updateUser(m.id, { is_admin: !m.is_admin }), m.is_admin ? 'Admin rights removed' : 'Made admin');
            }}
          >
            {m.is_admin ? 'Remove admin rights' : 'Make admin'}
          </MenuItem>,
          <MenuItem
            key="active"
            disabled={m.id === user.id}
            onClick={() => {
              setMenu(null);
              const active = m.is_active === false;
              act(() => Api.updateUser(m.id, { is_active: active }), active ? 'User enabled' : 'User disabled');
            }}
          >
            {m.is_active === false ? 'Enable account' : 'Disable account'}
          </MenuItem>,
          <MenuItem
            key="quota"
            onClick={() => {
              setMenu(null);
              setQuotaMb(m.storage_quota != null ? String(Math.round(m.storage_quota / 1048576)) : '');
              setQuotaUser(m);
            }}
          >
            Set storage quota
          </MenuItem>,
          <MenuItem
            key="pw"
            onClick={() => {
              setMenu(null);
              setNewPw('');
              setPwUser(m);
            }}
          >
            Reset password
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
            Delete user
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
        <PersonAddAlt1 sx={{ mr: 1 }} /> New user
      </Fab>
      </Portal>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="xs">
        <Box component="form" onSubmit={create}>
          <DialogTitle>Create user</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <TextField label="Username" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoFocus />
              <TextField label="Display name" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
              <TextField
                label="Password"
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="new-password"
              />
              <TextField
                label="Storage quota"
                type="number"
                value={form.quota_mb}
                onChange={(e) => setForm({ ...form, quota_mb: e.target.value })}
                helperText="Leave empty for no limit"
                slotProps={{ input: { endAdornment: <InputAdornment position="end">MB</InputAdornment> } }}
              />
              <FormControlLabel
                control={<Switch checked={form.is_admin} onChange={(e) => setForm({ ...form, is_admin: e.target.checked })} />}
                label="Administrator"
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button color="inherit" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="contained">
              Create
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={!!pwUser} onClose={() => setPwUser(null)} fullWidth maxWidth="xs">
        <DialogTitle>Reset password for @{pwUser?.username}</DialogTitle>
        <DialogContent>
          <TextField
            sx={{ mt: 1 }}
            fullWidth
            label="New password"
            type="password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            autoComplete="new-password"
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setPwUser(null)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={!newPw}
            onClick={() => {
              const u = pwUser;
              setPwUser(null);
              act(() => Api.updateUser(u.id, { password: newPw }), 'Password updated');
            }}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!quotaUser} onClose={() => setQuotaUser(null)} fullWidth maxWidth="xs">
        <DialogTitle>Storage quota for @{quotaUser?.username}</DialogTitle>
        <DialogContent>
          <TextField
            sx={{ mt: 1 }}
            fullWidth
            label="Quota"
            type="number"
            value={quotaMb}
            onChange={(e) => setQuotaMb(e.target.value)}
            helperText={`Currently using ${formatBytes(quotaUser?.storage_used || 0)}. Leave empty for no limit.`}
            slotProps={{ input: { endAdornment: <InputAdornment position="end">MB</InputAdornment> } }}
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setQuotaUser(null)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              const u = quotaUser;
              setQuotaUser(null);
              act(() => Api.updateUser(u.id, { storage_quota: toBytes(quotaMb) }), 'Quota updated');
            }}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!delUser} onClose={() => setDelUser(null)}>
        <DialogTitle>Delete @{delUser?.username}?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">This permanently deletes the account and all of its notes.</Typography>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setDelUser(null)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              const u = delUser;
              setDelUser(null);
              act(() => Api.deleteUser(u.id), 'User deleted');
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
