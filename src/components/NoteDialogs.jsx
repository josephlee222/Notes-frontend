import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Skeleton,
  Typography,
  useMediaQuery,
} from '@mui/material';
import ContentCopy from '@mui/icons-material/ContentCopy';
import IosShare from '@mui/icons-material/IosShare';
import LinkOff from '@mui/icons-material/LinkOff';
import { Api } from '../api';
import Markdown from './Markdown';
import { useShell } from './shell';
import { useNotes } from '../hooks';
import { addLabel, collectLabels, dedupeLabels, labelKey } from '../notes';
import { Checkbox, ListItemIcon } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import { ensurePush, pushState } from '../push';
import { sync } from '../sync';

export function LabelsDialog({ open, note, onClose, onSave }) {
  const notes = useNotes();
  const labels = useMemo(() => collectLabels(notes), [notes]);
  const [tags, setTags] = useState([]);
  const [q, setQ] = useState('');
  const full = useMediaQuery('(max-width:599px)');
  useEffect(() => {
    if (open) {
      setTags(dedupeLabels(note?.tags));
      setQ('');
    }
  }, [open, note]);
  const has = (name) => tags.some((t) => labelKey(t) === labelKey(name));
  const toggle = (name) => setTags(has(name) ? tags.filter((t) => labelKey(t) !== labelKey(name)) : addLabel(tags, name));
  const names = dedupeLabels([...labels.tags.map((t) => t.name), ...tags]);
  const shown = names
    .filter((n) => labelKey(n).includes(labelKey(q)))
    .sort((a, b) => {
      const pa = labelKey(a).split('/');
      const pb = labelKey(b).split('/');
      for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
        if (pa[i] !== pb[i]) return pa[i].localeCompare(pb[i]);
      }
      return pa.length - pb.length;
    });
  const nested = !q.trim();
  const canCreate = q.trim() && !names.some((n) => labelKey(n) === labelKey(q));
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" fullScreen={full}>
      <DialogTitle>Labels</DialogTitle>
      <DialogContent sx={{ px: 1.5 }}>
        <TextField
          fullWidth
          size="small"
          autoFocus={!full}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && q.trim()) {
              e.preventDefault();
              setTags(addLabel(tags, q));
              setQ('');
            }
          }}
          placeholder="Search or create a label"
          helperText='Use "/" to nest, for example Work/Projects'
          sx={{ px: 1, mt: 1, mb: 1 }}
        />
        <List dense>
          {canCreate && (
            <ListItemButton
              onClick={() => {
                setTags(addLabel(tags, q));
                setQ('');
              }}
            >
              <ListItemIcon>
                <AddRounded />
              </ListItemIcon>
              <ListItemText primary={`Create "${q.trim()}"`} />
            </ListItemButton>
          )}
          {shown.map((name) => {
            const parts = name.split('/').map((p) => p.trim()).filter(Boolean);
            const depth = nested ? parts.length - 1 : 0;
            const text = nested ? parts[parts.length - 1] : parts.join(' › ');
            return (
            <ListItemButton key={labelKey(name)} onClick={() => toggle(name)} sx={{ pl: 2 + depth * 3 }}>
              <ListItemIcon>
                <LabelOutlined fontSize={depth ? 'small' : 'medium'} />
              </ListItemIcon>
              <ListItemText primary={text} title={parts.join(' › ')} />
              <Checkbox edge="end" checked={has(name)} tabIndex={-1} slotProps={{ input: { 'aria-label': parts.join(' › ') } }} />
            </ListItemButton>
            );
          })}
          {!shown.length && !canCreate && (
            <Typography color="text.secondary" sx={{ px: 2, py: 1 }}>
              No labels yet. Type a name to create one.
            </Typography>
          )}
        </List>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="contained" onClick={() => onSave({ tags: q.trim() ? addLabel(tags, q) : tags, folder: null })}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function toLocalInput(iso) {
  const d = iso ? new Date(iso) : new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ReminderDialog({ open, note, onClose, onSave }) {
  const { toast } = useShell();
  const [value, setValue] = useState('');
  const [push, setPush] = useState('unknown');
  useEffect(() => {
    if (open) {
      setValue(toLocalInput(note?.reminder_at));
      pushState().then(setPush);
    }
  }, [open, note]);

  const presets = [
    { label: 'In 1 hour', at: () => new Date(Date.now() + 3600e3) },
    {
      label: 'This evening',
      at: () => {
        const d = new Date();
        d.setHours(18, 0, 0, 0);
        if (d < new Date()) d.setDate(d.getDate() + 1);
        return d;
      },
    },
    {
      label: 'Tomorrow 9 AM',
      at: () => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        d.setHours(9, 0, 0, 0);
        return d;
      },
    },
  ];

  const save = async () => {
    const d = new Date(value);
    if (isNaN(d)) return;
    if (d < new Date()) {
      toast('Pick a time in the future');
      return;
    }
    onSave(d.toISOString());
    if (push !== 'subscribed') {
      const r = await ensurePush();
      if (r !== 'subscribed') toast(r === 'denied' ? 'Notifications are blocked for this site' : 'Reminder saved. Notifications will be set up when you are online.');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Remind me</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            {presets.map((p) => (
              <Chip key={p.label} label={p.label} onClick={() => setValue(toLocalInput(p.at().toISOString()))} />
            ))}
          </Stack>
          <TextField
            type="datetime-local"
            label="Date and time"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          {push === 'denied' && (
            <Alert severity="warning">Notifications are blocked. Allow them in your browser settings to get reminders.</Alert>
          )}
          {push === 'unsupported' && (
            <Alert severity="info">This browser can't show push notifications. Install the app to get reminders.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {note?.reminder_at && (
          <Button color="inherit" onClick={() => onSave(null)} sx={{ mr: 'auto' }}>
            Remove
          </Button>
        )}
        <Button color="inherit" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="contained" onClick={save}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function ShareDialog({ open, note, onClose, onShareId }) {
  const { toast } = useShell();
  const [busy, setBusy] = useState(false);
  const url = note?.share_id ? `${location.origin}/s/${note.share_id}` : null;

  const createLink = async () => {
    setBusy(true);
    try {
      await sync(); // make sure the note exists on the server first
      const r = await Api.share(note.id);
      onShareId(r.share_id);
    } catch (e) {
      toast(e.status === 0 ? 'Creating a link needs an internet connection' : e.message);
    } finally {
      setBusy(false);
    }
  };
  const removeLink = async () => {
    setBusy(true);
    try {
      await Api.unshare(note.id);
      onShareId(null);
      toast('Link removed');
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    await navigator.clipboard?.writeText(url);
    toast('Link copied');
  };
  const nativeShare = async (withLink) => {
    try {
      await navigator.share(
        withLink ? { title: note.title || 'Note', url } : { title: note.title || 'Note', text: `${note.title ? note.title + '\n\n' : ''}${note.content}` },
      );
    } catch {
      /* cancelled */
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Share note</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            {url ? 'Anyone with this link can read this note. It stays up to date as you edit.' : 'Create a public read-only link, or send the text with another app.'}
          </Typography>
          {url && <TextField value={url} slotProps={{ input: { readOnly: true } }} onFocus={(e) => e.target.select()} fullWidth />}
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            {url ? (
              <>
                <Button variant="contained" startIcon={<ContentCopy />} onClick={copy}>
                  Copy link
                </Button>
                {navigator.share && (
                  <Button variant="outlined" startIcon={<IosShare />} onClick={() => nativeShare(true)}>
                    Share link
                  </Button>
                )}
              </>
            ) : (
              <Button variant="contained" onClick={createLink} disabled={busy}>
                {busy ? <CircularProgress size={20} /> : 'Create public link'}
              </Button>
            )}
            {navigator.share && (
              <Button variant="outlined" color="inherit" startIcon={<IosShare />} onClick={() => nativeShare(false)}>
                Send as text
              </Button>
            )}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        {url && (
          <Button color="error" startIcon={<LinkOff />} onClick={removeLink} disabled={busy} sx={{ mr: 'auto' }}>
            Stop sharing
          </Button>
        )}
        <Button color="inherit" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function HistoryDialog({ open, note, onClose, onRestore }) {
  const fullScreen = useMediaQuery('(max-width:600px)');
  const [versions, setVersions] = useState(null);
  const [error, setError] = useState('');
  const [sel, setSel] = useState(null);
  useEffect(() => {
    if (!open) return;
    setVersions(null);
    setSel(null);
    setError('');
    sync()
      .then(() => Api.versions(note.id))
      .then((r) => setVersions(r.versions || []))
      .catch((e) => setError(e.status === 0 ? 'Version history needs an internet connection.' : e.message));
  }, [open, note?.id]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>{sel ? new Date(sel.created_at).toLocaleString() : 'Version history'}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="warning">{error}</Alert>}
        {!error && !versions && (
          <Box aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <Box key={i} sx={{ py: 1, px: 2 }}>
                <Skeleton variant="text" sx={{ width: '45%' }} />
                <Skeleton variant="text" sx={{ width: '80%' }} />
              </Box>
            ))}
          </Box>
        )}
        {versions && !sel && versions.length === 0 && (
          <Typography color="text.secondary">No earlier versions yet. Versions are saved as you edit.</Typography>
        )}
        {versions && !sel && versions.length > 0 && (
          <List disablePadding>
            {versions.map((v) => (
              <ListItemButton key={v.id} onClick={() => setSel(v)}>
                <ListItemText
                  primary={
                    <>
                      {new Date(v.created_at).toLocaleString()}
                      {v.source && (
                        <Chip
                          size="small"
                          label={`Before ${v.source.replace(/ \(access token\)$/, '')} edited`}
                          sx={{ ml: 1, height: 22, bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', verticalAlign: 'text-bottom' }}
                        />
                      )}
                    </>
                  }
                  secondary={(v.title || '') + (v.content ? ` · ${v.content.slice(0, 80)}` : '')}
                  slotProps={{ secondary: { noWrap: true } }}
                />
              </ListItemButton>
            ))}
          </List>
        )}
        {sel && (
          <>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
              {sel.title || 'Untitled'}
            </Typography>
            <Markdown>{sel.content}</Markdown>
          </>
        )}
      </DialogContent>
      <DialogActions>
        {sel ? (
          <>
            <Button color="inherit" onClick={() => setSel(null)}>
              Back
            </Button>
            <Button variant="contained" onClick={() => onRestore(sel)}>
              Restore this version
            </Button>
          </>
        ) : (
          <Button color="inherit" onClick={onClose}>
            Close
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
