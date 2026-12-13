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
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
} from '@mui/material';
import ContentCopy from '@mui/icons-material/ContentCopy';
import IosShare from '@mui/icons-material/IosShare';
import LinkOff from '@mui/icons-material/LinkOff';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import LinkRounded from '@mui/icons-material/LinkRounded';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import PeoplePanel from './PeoplePanel';
import { Api } from '../api';
import Markdown from './Markdown';
import { useShell } from './shell';
import { useNotes } from '../hooks';
import { addLabel, dedupeLabels, labelKey } from '../notes';
import { ancestorsOf, buildLabelTree, colorOf, flatten, LABEL_COLORS, useLabelPrefs } from '../labels';
import { ColorDot } from './LabelsSection';
import ChevronRight from '@mui/icons-material/ChevronRight';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { Checkbox, IconButton, ListItemIcon } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import { ensurePush, pushState } from '../push';
import { sync } from '../sync';
import { dateTime } from '../format';
import { chevronTransition, foldProps, toggleFold } from '../motion';
import { useLoad, useResetOn } from '../useReset';

// Pick a note's labels from the same tree as the drawer: the note's own labels sit at the top
// as chips, the tree opens to them, and labels show their colours. Typing filters to matching
// labels (with their parents for context) and offers to create a new one.
export function LabelsDialog({ open, note, onClose, onSave }) {
  const notes = useNotes();
  const prefs = useLabelPrefs();
  const [tags, setTags] = useState([]);
  const [q, setQ] = useState('');
  const [openKeys, setOpenKeys] = useState(() => new Set());
  const full = useMediaQuery('(max-width:599px)');
  useResetOn([open, note], () => {
    if (!open) return;
    const t = dedupeLabels(note?.tags);
    setTags(t);
    setQ('');
    setOpenKeys(new Set(t.flatMap((x) => ancestorsOf(labelKey(x)))));
  });
  const tree = useMemo(() => buildLabelTree(notes, tags), [notes, tags]);
  const has = (name) => tags.some((t) => labelKey(t) === labelKey(name));
  const toggle = (name) => setTags(has(name) ? tags.filter((t) => labelKey(t) !== labelKey(name)) : addLabel(tags, name));
  const query = labelKey(q).replace(/\s*\/\s*/g, '/');
  // While searching, show every match with its parents, all opened.
  const matchKeys = useMemo(() => {
    if (!query) return null;
    const keep = new Set();
    for (const n of tree.byKey.values()) if (n.key.includes(query)) [n.key, ...ancestorsOf(n.key)].forEach((k) => keep.add(k));
    return keep;
  }, [tree, query]);
  const rows = flatten(
    matchKeys ? tree.roots.filter((r) => matchKeys.has(r.key)) : tree.roots,
    prefs.sort,
    (n) => (matchKeys ? true : openKeys.has(n.key)),
  ).filter((n) => !matchKeys || matchKeys.has(n.key));
  const canCreate = q.trim() && !tree.byKey.has(labelKey(q.split('/').map((p) => p.trim()).filter(Boolean).join('/')));
  const create = () => {
    setTags(addLabel(tags, q));
    setOpenKeys((s) => new Set([...s, ...ancestorsOf(labelKey(q))]));
    setQ('');
  };
  const flip = (key) => {
    const n = new Set(openKeys);
    if (n.has(key)) n.delete(key);
    else n.add(key);
    toggleFold(key, n.has(key), () => setOpenKeys(n));
  };
  // A closed parent still says how many of its sub-labels are on the note.
  const inside = (node) => tags.filter((t) => labelKey(t).startsWith(node.key + '/')).length;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" fullScreen={full} slotProps={{ paper: { sx: { height: full ? undefined : 'min(720px, calc(100% - 64px))' } } }}>
      <DialogTitle sx={{ pb: 1 }}>Labels</DialogTitle>
      <Box sx={{ px: 2, pb: 1 }}>
        <TextField
          fullWidth
          size="small"
          autoFocus={!full}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && q.trim()) {
              e.preventDefault();
              create();
            }
          }}
          placeholder="Search or create a label"
          helperText='Use "/" to nest, for example Work/Projects'
          slotProps={{ input: { startAdornment: <SearchRounded sx={{ mr: 1, color: 'text.secondary', fontSize: 20 }} /> } }}
        />
        {tags.length > 0 && (
          <Box sx={{ mt: 1.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 500 }}>
              On this note
            </Typography>
            <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: 'wrap' }}>
              {tags.map((t) => {
                const c = colorOf(t, prefs.colors);
                return (
                  <Chip
                    key={labelKey(t)}
                    size="small"
                    label={t.split('/').map((p) => p.trim()).join(' › ')}
                    icon={c ? <ColorDot color={c} size={10} /> : <LabelOutlined />}
                    onDelete={() => toggle(t)}
                    slotProps={{ deleteIcon: { 'aria-label': `Remove ${t.split('/').join(' › ')}` } }}
                    sx={{ maxWidth: '100%', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '& .MuiChip-icon': { ml: '8px', color: 'inherit' }, '& .MuiChip-deleteIcon': { color: 'inherit', opacity: 0.7 } }}
                  />
                );
              })}
            </Stack>
          </Box>
        )}
      </Box>
      <DialogContent dividers sx={{ px: 1, py: 0.5 }}>
        <List dense disablePadding aria-label="All labels">
          {canCreate && (
            <ListItemButton onClick={create} sx={{ borderRadius: '22px', minHeight: 44 }}>
              <ListItemIcon sx={{ minWidth: 40, pl: 0.5 }}>
                <AddRounded />
              </ListItemIcon>
              <ListItemText primary={`Create "${q.trim().split('/').map((p) => p.trim()).filter(Boolean).join(' › ')}"`} />
            </ListItemButton>
          )}
          {rows.map((node) => {
            const own = LABEL_COLORS[prefs.colors?.[node.key]];
            const open = matchKeys ? true : openKeys.has(node.key);
            const kids = node.children.length > 0;
            const within = !open && kids ? inside(node) : 0;
            const checked = has(node.path);
            return (
              <Box key={node.key} component="li" {...foldProps(node.key)} sx={{ position: 'relative', display: 'flex', alignItems: 'center', listStyle: 'none', pl: node.depth * 1.75 }}>
                {Array.from({ length: node.depth }, (_, d) => (
                  <Box key={d} aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: 16 + d * 14, width: '1px', bgcolor: 'divider' }} />
                ))}
                <Box sx={{ width: 32, flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
                  {kids && !matchKeys && (
                    <IconButton size="small" aria-label={`${open ? 'Collapse' : 'Expand'} ${node.leaf}`} aria-expanded={open} onClick={() => flip(node.key)} sx={{ color: 'text.secondary' }}>
                      <ChevronRight sx={{ fontSize: 20, transform: open ? 'rotate(90deg)' : 'none', transition: chevronTransition }} />
                    </IconButton>
                  )}
                </Box>
                <ListItemButton
                  onClick={() => toggle(node.path)}
                  role="checkbox"
                  aria-checked={checked}
                  title={node.path.split('/').join(' › ')}
                  sx={{ flex: 1, minWidth: 0, minHeight: 44, py: 0.25, pl: 0.5, pr: 1.5, borderRadius: '22px', gap: 1 }}
                >
                  <Box sx={{ width: 24, flexShrink: 0, display: 'flex', justifyContent: 'center', color: 'text.secondary' }}>
                    {own ? <ColorDot color={own} size={12} /> : <LabelOutlined sx={{ fontSize: node.depth ? 18 : 20 }} />}
                  </Box>
                  <ListItemText
                    primary={node.leaf}
                    secondary={within ? `${within} on this note` : null}
                    sx={{ minWidth: 0, my: 0 }}
                    slotProps={{ primary: { sx: { overflowWrap: 'anywhere', fontWeight: checked ? 600 : 400 } }, secondary: { sx: { color: 'primary.main', fontWeight: 500 } } }}
                  />
                  <Checkbox edge="end" checked={checked} tabIndex={-1} disableRipple slotProps={{ input: { 'aria-hidden': true } }} sx={{ p: 1 }} />
                </ListItemButton>
              </Box>
            );
          })}
          {!rows.length && !canCreate && (
            <Typography color="text.secondary" sx={{ px: 2, py: 2 }}>
              {query ? 'No labels match.' : 'No labels yet. Type a name to create one.'}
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
  useResetOn([open, note], () => {
    if (open) setValue(toLocalInput(note?.reminder_at));
  });
  useEffect(() => {
    if (open) pushState().then(setPush);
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
            // The field's own format depends on the browser, so spell the date out underneath.
            helperText={value && !isNaN(new Date(value)) ? new Date(value).toLocaleString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : ' '}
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

// One Share dialog for both ways of sharing: People (named accounts that can view or edit)
// and Link or text (a public read-only link, or the text sent with another app).
export function ShareDialog({ open, tab, onTab, note, onClose, onShareId, onPeopleChanged, onLeft }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ pb: 0 }}>Share</DialogTitle>
      <Tabs value={tab} onChange={(_, v) => onTab(v)} variant="fullWidth" sx={{ px: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Tab value="people" label="People" icon={<PersonAddAltOutlined />} iconPosition="start" sx={{ minHeight: 48 }} />
        <Tab value="share" label="Link or text" icon={<LinkRounded />} iconPosition="start" sx={{ minHeight: 48 }} />
      </Tabs>
      <DialogContent sx={{ pt: '20px !important' }}>
        {tab === 'people' ? <PeoplePanel open={open} note={note} onChanged={onPeopleChanged} onLeft={onLeft} /> : <LinkPanel note={note} onShareId={onShareId} />}
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function LinkPanel({ note, onShareId }) {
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
      {url && (
        <Button color="error" startIcon={<LinkOff />} onClick={removeLink} disabled={busy} sx={{ alignSelf: 'flex-start' }}>
          Stop sharing
        </Button>
      )}
    </Stack>
  );
}

export function HistoryDialog({ open, note, onClose, onRestore }) {
  const fullScreen = useMediaQuery('(max-width:600px)');
  const [sel, setSel] = useState(null);
  useResetOn([open, note?.id], () => setSel(null));
  const { data: versions = null, error } = useLoad(
    open,
    () =>
      sync()
        .then(() => Api.versions(note.id))
        .then((r) => r.versions || []),
    [note?.id],
    { keepData: false, onError: (e) => (e.status === 0 ? 'Version history needs an internet connection.' : e.message) },
  );

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>{sel ? dateTime(sel.created_at) : 'Version history'}</DialogTitle>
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
          <Stack spacing={1} sx={{ alignItems: 'center', textAlign: 'center', py: 6, px: 2, color: 'text.secondary' }}>
            <HistoryRounded sx={{ fontSize: 64, color: 'primary.main' }} />
            <Typography variant="h6" color="text.primary">
              No earlier versions yet
            </Typography>
            <Typography variant="body2" sx={{ maxWidth: 320 }}>
              A version is saved as you edit, so you can look back or restore one here later.
            </Typography>
          </Stack>
        )}
        {versions && !sel && versions.length > 0 && (
          <List disablePadding>
            {versions.map((v) => (
              <ListItemButton key={v.id} onClick={() => setSel(v)}>
                <ListItemText
                  primary={
                    <>
                      {dateTime(v.created_at)}
                      {v.source && (
                        <Chip
                          size="small"
                          label={v.source.startsWith('Live: ') ? `Before live editing by ${v.source.slice(6).split(', ').join(', ').replace(/, ([^,]*)$/, ' and $1')}` : `Before ${v.source.replace(/ \(access token\)$/, '')} edited`}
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
