import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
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
import { t } from '../i18n';
import { initial } from '../people';
import { useLatest } from '../useLatest';

// The People part of the Share dialog: add someone by username, see who has access, leave. onCount(n): how many have.
export default function PeoplePanel({ open, note, onCount, onLeft }) {
  const { user } = useAuth();
  const [list, setList] = useState(null);
  const [username, setUsername] = useState('');
  const [permission, setPermission] = useState('edit');
  const [error, setError] = useState('');
  const isOwner = !note?.permission || note.permission === 'owner';

  const noteId = note?.id;
  const count = useLatest(onCount);
  const fetchList = useCallback(() => {
    Api.collaborators(noteId)
      .then((r) => {
        const people = r.collaborators || [];
        setList(people);
        count.current?.(people.length);
      })
      .catch((e) => setError(e.status === 0 ? t('Sharing with people needs an internet connection.') : e.message));
  }, [noteId, count]);
  const load = () => {
    setError('');
    fetchList();
  };

  // Opening the panel starts from a fresh list.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setList(null);
      setError('');
    }
  }
  useEffect(() => {
    if (open) fetchList();
  }, [open, fetchList]);

  const add = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await Api.addCollaborator(note.id, username.trim(), permission);
      setUsername('');
      load();
    } catch (err) {
      setError(err.status === 404 ? t('No user called "{name}"', { name: username.trim() }) : err.message);
    }
  };
  const remove = async (c) => {
    try {
      await Api.removeCollaborator(note.id, c.user_id);
      if (c.user_id === user.id) {
        onLeft?.();
        return;
      }
      load();
    } catch (err) {
      setError(err.message);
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
            <Button type="submit" variant="contained" disabled={!username.trim()}>
              {t('Add')}
            </Button>
          </Stack>
        </Stack>
      )}
      {!isOwner && (
        <Typography variant="body2" color="text.secondary">
          {note.permission === 'view'
            ? t('Owned by {name}. You can view this note.', { name: note.owner_name || '?' })
            : t('Owned by {name}. You can edit this note.', { name: note.owner_name || '?' })}
        </Typography>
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
              primary={c.user_id === user.id ? t('{name} (you)', { name: c.display_name || c.username }) : c.display_name || c.username}
              secondary={`@${c.username} · ${c.permission === 'view' ? t('can view') : t('can edit')}`}
            />
          </ListItem>
        ))}
        {list && list.length === 0 && (
          <Typography variant="body2" color="text.secondary">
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
