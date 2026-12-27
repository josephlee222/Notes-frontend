import { useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import PersonRemoveOutlined from '@mui/icons-material/PersonRemoveOutlined';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { useOnline } from '../hooks';
import { t } from '../i18n';
import { initial } from '../people';
import { useLatest } from '../useLatest';
import { useLoad } from '../useReset';
import { uploaded } from './uploaded';

const reason = (e) => (e.status === 0 && !e.code ? t('Sharing with people needs an internet connection.') : e.message);

// The People part of the Share dialog: add someone by username, see who has access, leave. onCount(n): how many have.
export default function PeoplePanel({ open, note, onCount, onLeft }) {
  const { user } = useAuth();
  const online = useOnline();
  const [username, setUsername] = useState('');
  const [permission, setPermission] = useState('edit');
  const [adding, setAdding] = useState(false);
  const isOwner = !note?.permission || note.permission === 'owner';

  const count = useLatest(onCount);
  const { data: list, error, setError, reload } = useLoad(
    open,
    async () => {
      await uploaded(note);
      const people = (await Api.collaborators(note.id)).collaborators || [];
      count.current?.(people.length);
      return people;
    },
    [note?.id, !!note?.permission, online],
    { onError: reason },
  );

  const add = async (e) => {
    e.preventDefault();
    if (adding) return;
    const name = username.trim();
    setError('');
    setAdding(true);
    try {
      await uploaded(note);
      await Api.addCollaborator(note.id, name, permission);
      setUsername('');
      reload();
    } catch (err) {
      setError(err.code === 'no_user' ? t('No user called "{name}"', { name }) : reason(err));
    } finally {
      setAdding(false);
    }
  };
  const remove = async (c) => {
    try {
      await Api.removeCollaborator(note.id, c.user_id);
      if (c.user_id === user.id) {
        onLeft?.();
        return;
      }
      reload();
    } catch (err) {
      setError(reason(err));
    }
  };

  return (
    <Stack spacing={2}>
      {error && <Alert severity="warning">{error}</Alert>}
      {isOwner && (
        <Stack spacing={1.5} component="form" onSubmit={add}>
          <TextField label={t('Username')} placeholder={t('Their username')} value={username} onChange={(e) => setUsername(e.target.value)} fullWidth autoComplete="off" autoCapitalize="none" />
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Select size="small" value={permission} onChange={(e) => setPermission(e.target.value)} inputProps={{ 'aria-label': t('Permission') }} sx={{ flex: 1 }}>
              <MenuItem value="edit">{t('Can edit')}</MenuItem>
              <MenuItem value="view">{t('Can view')}</MenuItem>
            </Select>
            <Button type="submit" variant="contained" disabled={!username.trim()} loading={adding}>
              {t('Add')}
            </Button>
          </Stack>
        </Stack>
      )}
      {!isOwner && (
        <Typography variant="body2">
          {note.permission === 'view'
            ? t('Owned by {name}. You can view this note.', { name: note.owner_name || '?' })
            : t('Owned by {name}. You can edit this note.', { name: note.owner_name || '?' })}
        </Typography>
      )}
      {!list && !error && (
        // (Mostly the answer is here at once: a spinner would only flash. While someone is added, the button has one.)
        <Box sx={{ textAlign: 'center', visibility: adding ? 'hidden' : 'visible', '@keyframes listWait': { from: { opacity: 0 } }, animation: 'listWait 200ms linear 400ms backwards' }}>
          <CircularProgress size={24} aria-label={t('Loading')} />
        </Box>
      )}
      <List dense disablePadding>
        {(list || []).map((c) => (
          <ListItem
            key={c.user_id}
            secondaryAction={
              (isOwner || c.user_id === user.id) && (
                <IconButton edge="end" aria-label={c.user_id === user.id ? t('Leave note') : t('Remove {name}', { name: c.username })} onClick={() => remove(c)}>
                  <PersonRemoveOutlined />
                </IconButton>
              )
            }
          >
            <ListItemAvatar>
              <Avatar sx={{ bgcolor: 'grey.500', width: 32, height: 32, fontSize: 14 }}>{initial(c.display_name || c.username)}</Avatar>
            </ListItemAvatar>
            <ListItemText
              sx={{ overflowWrap: 'anywhere' }}
              primary={c.user_id === user.id ? t('{name} (you)', { name: c.display_name || c.username }) : c.display_name || c.username}
              secondary={`@${c.username} · ${c.permission === 'view' ? t('can view') : t('can edit')}`}
            />
          </ListItem>
        ))}
        {list && list.length === 0 && (
          <Typography variant="body2" color="textSecondary">
            {t('Only you can see this note. Add someone by their username.')}
          </Typography>
        )}
      </List>
      {!isOwner && (
        <Button color="error" onClick={() => remove({ user_id: user.id })} sx={{ alignSelf: 'flex-start' }}>
          {t('Leave note')}
        </Button>
      )}
    </Stack>
  );
}
