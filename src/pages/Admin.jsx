import { useState } from 'react';
import {
  Portal,
  Alert,
  Avatar,
  Box,
  Chip,
  Fab,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import PersonAddAlt1 from '@mui/icons-material/PersonAddAlt1';
import MoreVert from '@mui/icons-material/MoreVert';
import Refresh from '@mui/icons-material/Refresh';
import { Navigate } from 'react-router-dom';
import StorageBar from '../components/StorageBar';
import TopBar from '../components/TopBar';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { useOnline } from '../hooks';
import { useShell } from '../components/shell';
import { formatBytes, dateOnly } from '../format';
import { t } from '../i18n';
import { initial } from '../people';
import { Skeleton } from '@mui/material';
import { useLoad } from '../useReset';
import { atEnd } from '../components/edges';
import { CreateDialog, DeleteDialog, PasswordDialog, QuotaDialog, RightsDialog } from './admin/UserDialogs';

const DIALOGS = { create: CreateDialog, rights: RightsDialog, quota: QuotaDialog, password: PasswordDialog, delete: DeleteDialog };

export default function Admin({ embedded = false }) {
  const { user } = useAuth();
  const online = useOnline();
  const { toast } = useShell();
  const [menu, setMenu] = useState(null);
  // The window that is open: { which, user, open, n }. It stays while it closes, and each time it opens it is a new one.
  const [dialog, setDialog] = useState(null);
  const ask = (which, about) => {
    setMenu(null);
    setDialog((d) => ({ which, user: about, open: true, n: (d?.n || 0) + 1 }));
  };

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
      if (e.status === 404) load(); // somebody else has deleted the account meanwhile
    }
  };

  const m = menu?.user;
  const Ask = dialog && DIALOGS[dialog.which];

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
                    sx={{ overflowWrap: 'anywhere' }}
                    primary={
                      <Stack sx={{ alignItems: 'center', flexWrap: 'wrap' }} direction="row" spacing={1}>
                        <Box component="span" sx={{ minWidth: 0 }}>{u.display_name || u.username}</Box>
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
                        <StorageBar user={u} height={4} sx={{ mt: 0.5, maxWidth: 220 }} />
                      </>
                    }
                  />
                </ListItem>
              ))}
              {users.length === 0 && (
                <Typography sx={{ p: 3 }} color="textSecondary">
                  {t('No users.')}
                </Typography>
              )}
            </List>
          </Paper>
        )}
      </Box>

      <Menu {...atEnd} anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        {m && [
          <MenuItem key="admin" disabled={m.id === user.id} onClick={() => ask('rights', m)}>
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
          <MenuItem key="quota" onClick={() => ask('quota', m)}>
            {t('Set storage quota')}
          </MenuItem>,
          <MenuItem key="pw" onClick={() => ask('password', m)}>
            {t('Reset password')}
          </MenuItem>,
          <MenuItem key="del" disabled={m.id === user.id} sx={{ color: 'error.main' }} onClick={() => ask('delete', m)}>
            {t('Delete user')}
          </MenuItem>,
        ]}
      </Menu>

      <Portal>
      <Fab
        variant="extended"
        color="primary"
        disabled={!online}
        onClick={() => ask('create')}
        sx={{ position: 'fixed', right: 'calc(20px + var(--edge-r))', bottom: 'calc(20px + env(safe-area-inset-bottom))' }}
      >
        <PersonAddAlt1 sx={{ mr: 1 }} /> {t('New user')}
      </Fab>
      </Portal>

      {Ask && <Ask key={dialog.n} user={dialog.user} open={dialog.open} onClose={() => setDialog((d) => ({ ...d, open: false }))} onDone={load} />}
    </>
  );
}
