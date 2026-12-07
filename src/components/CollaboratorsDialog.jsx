import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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

export default function CollaboratorsDialog({ open, note, onClose, onChanged, onLeft }) {
  const { user } = useAuth();
  const [list, setList] = useState(null);
  const [username, setUsername] = useState('');
  const [permission, setPermission] = useState('edit');
  const [error, setError] = useState('');
  const isOwner = !note?.permission || note.permission === 'owner';

  const load = useCallback(() => {
    setError('');
    Api.collaborators(note.id)
      .then((r) => setList(r.collaborators || []))
      .catch((e) => setError(e.status === 0 ? 'Sharing with people needs an internet connection.' : e.message));
  }, [note?.id]);

  useEffect(() => {
    if (open) {
      setList(null);
      load();
    }
  }, [open, load]);

  const add = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await Api.addCollaborator(note.id, username.trim(), permission);
      setUsername('');
      load();
      onChanged?.(1);
    } catch (err) {
      setError(err.status === 404 ? `No user called "${username.trim()}"` : err.message);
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
      onChanged?.(-1);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{isOwner ? 'Share with people' : 'People on this note'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {error && <Alert severity="warning">{error}</Alert>}
          {isOwner && (
            <Stack spacing={1.5} component="form" onSubmit={add} sx={{ pt: 1 }}>
              <TextField label="Username" placeholder="Their username" value={username} onChange={(e) => setUsername(e.target.value)} fullWidth autoComplete="off" autoCapitalize="none" />
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Select size="small" value={permission} onChange={(e) => setPermission(e.target.value)} inputProps={{ 'aria-label': 'Permission' }} sx={{ flex: 1 }}>
                  <MenuItem value="edit">Can edit</MenuItem>
                  <MenuItem value="view">Can view</MenuItem>
                </Select>
                <Button type="submit" variant="contained" disabled={!username.trim()}>
                  Add
                </Button>
              </Stack>
            </Stack>
          )}
          {!isOwner && (
            <Typography variant="body2" color="text.secondary">
              Owned by {note?.owner_name}. You {note?.permission === 'view' ? 'can view' : 'can edit'} this note.
            </Typography>
          )}
          <List dense disablePadding>
            {(list || []).map((c) => (
              <ListItem
                key={c.user_id}
                secondaryAction={
                  (isOwner || c.user_id === user.id) && (
                    <IconButton edge="end" aria-label={c.user_id === user.id ? 'Leave note' : `Remove ${c.username}`} onClick={() => remove(c)}>
                      <PersonRemoveOutlined />
                    </IconButton>
                  )
                }
              >
                <ListItemAvatar>
                  <Avatar sx={{ bgcolor: 'grey.500', width: 32, height: 32, fontSize: 14 }}>{(c.display_name || c.username)[0].toUpperCase()}</Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={`${c.display_name || c.username}${c.user_id === user.id ? ' (you)' : ''}`}
                  secondary={`@${c.username} · ${c.permission === 'view' ? 'can view' : 'can edit'}`}
                />
              </ListItem>
            ))}
            {list && list.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                Only you can see this note. Add someone by their username.
              </Typography>
            )}
          </List>
        </Stack>
      </DialogContent>
      <DialogActions>
        {!isOwner && (
          <Button color="error" sx={{ mr: 'auto' }} onClick={() => remove({ user_id: user.id })}>
            Leave note
          </Button>
        )}
        <Button color="inherit" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}
