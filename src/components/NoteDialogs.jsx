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
import { plainNote } from '../markdown/plain';
import { oneLine } from '../preview';
import { useShell } from './shell';
import { useNotes } from '../hooks';
import { readText, textOf } from '../lockedText';
import { addLabel, dedupeLabels, labelKey, LABEL_MAX, LABELS_MAX, typedLabel } from '../notes';
import { ancestorsOf, colorOf, flatten, LABEL_COLORS, useLabelPrefs, useLabelTree } from '../labels';
import { ColorDot } from './LabelsSection';
import { labelNote } from './labelNote';
import ChevronRight from '@mui/icons-material/ChevronRight';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { Checkbox, IconButton, ListItemIcon } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import { ensurePush, pushState } from '../push';
import { sync } from '../sync';
import { dateTime, formatDate } from '../format';
import { isEnter } from '../keys';
import { picture } from './picture';
import { listOf, num, t } from '../i18n';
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
    const own = dedupeLabels(note?.tags);
    setTags(own);
    setQ('');
    setOpenKeys(new Set(own.flatMap((x) => ancestorsOf(labelKey(x)))));
  });
  const tree = useLabelTree(notes, tags);
  const has = (name) => tags.some((tag) => labelKey(tag) === labelKey(name));
  const noRoom = tags.length >= LABELS_MAX;
  const add = (name) => (noRoom ? tags : addLabel(tags, name));
  const toggle = (name) => setTags(has(name) ? tags.filter((tag) => labelKey(tag) !== labelKey(name)) : add(name));
  const query = labelKey(q).replace(/\s*[/／]\s*/g, '/');
  // While searching, show every match with its parents, all opened.
  const matchKeys = useMemo(() => {
    if (!query) return null;
    const keep = new Set();
    for (const n of tree.byKey.values()) if (typedLabel(n.key).includes(query)) [n.key, ...ancestorsOf(n.key)].forEach((k) => keep.add(k));
    return keep;
  }, [tree, query]);
  const rows = flatten(
    matchKeys ? tree.roots.filter((r) => matchKeys.has(r.key)) : tree.roots,
    prefs.sort,
    (n) => (matchKeys ? true : openKeys.has(n.key)),
  ).filter((n) => !matchKeys || matchKeys.has(n.key));
  // The label typed: the one there is by that name (which may be written with a ／ itself), or a new one.
  const wanted = addLabel([], typedLabel(q))[0] || '';
  const known = wanted && [...tree.byKey.values()].find((n) => typedLabel(n.key) === labelKey(wanted));
  const typed = known ? known.path : wanted;
  const canCreate = wanted && !known;
  const create = () => {
    setTags(add(typed));
    setOpenKeys((s) => new Set([...s, ...ancestorsOf(labelKey(typed))]));
    setQ('');
  };
  const flip = (key) => {
    const n = new Set(openKeys);
    if (n.has(key)) n.delete(key);
    else n.add(key);
    toggleFold(key, n.has(key), () => setOpenKeys(n));
  };
  // A closed parent still says how many of its sub-labels are on the note.
  const inside = (node) => tags.filter((tag) => labelKey(tag).startsWith(node.key + '/')).length;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" fullScreen={full} slotProps={{ paper: { sx: { height: full ? undefined : 'min(720px, calc(100% - 64px))' } } }}>
      <DialogTitle sx={{ pb: 1 }}>{t('Labels')}</DialogTitle>
      <Box sx={{ px: 2, pb: 1 }}>
        <TextField
          fullWidth
          size="small"
          autoFocus={!full}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (isEnter(e) && q.trim()) {
              e.preventDefault();
              create();
            }
          }}
          placeholder={t('Search or create a label')}
          helperText={noRoom ? t('A note can have up to {n} labels', { n: num(LABELS_MAX) }) : labelNote(q) || t('Use "/" to nest, for example Work/Projects')}
          slotProps={{ htmlInput: { maxLength: LABEL_MAX, 'aria-label': t('Search or create a label') }, input: { startAdornment: <SearchRounded sx={{ mr: 1, color: 'text.secondary', fontSize: 20 }} /> } }}
        />
        {tags.length > 0 && (
          <Box sx={{ mt: 1.5 }}>
            <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 0.75, fontWeight: 500 }}>
              {t('On this note')}
            </Typography>
            <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: 'wrap' }}>
              {tags.map((tag) => {
                const c = colorOf(tag, prefs.colors);
                const path = tag.split('/').map((p) => p.trim()).join(' › ');
                return (
                  <Chip
                    key={labelKey(tag)}
                    size="small"
                    label={path}
                    icon={c ? <ColorDot color={c} size={10} /> : <LabelOutlined />}
                    onDelete={() => toggle(tag)}
                    slotProps={{ deleteIcon: { 'aria-label': t('Remove {name}', { name: path }) } }}
                    sx={{ maxWidth: '100%', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '& .MuiChip-icon': { ml: '8px', color: 'inherit' }, '& .MuiChip-deleteIcon': { color: 'inherit', opacity: 0.7 } }}
                  />
                );
              })}
            </Stack>
          </Box>
        )}
      </Box>
      <DialogContent dividers sx={{ px: 1, py: 0.5 }}>
        <List component="div" role="group" dense disablePadding aria-label={t('All labels')}>
          {canCreate && (
            <ListItemButton onClick={create} sx={{ borderRadius: '22px', minHeight: 44 }}>
              <ListItemIcon sx={{ minWidth: 40, pl: 0.5 }}>
                <AddRounded />
              </ListItemIcon>
              <ListItemText primary={t('Create "{name}"', { name: q.trim().split('/').map((p) => p.trim()).filter(Boolean).join(' › ') })} />
            </ListItemButton>
          )}
          {rows.map((node) => {
            const own = LABEL_COLORS[prefs.colors[node.key]];
            const open = matchKeys ? true : openKeys.has(node.key);
            const kids = node.children.length > 0;
            const within = !open && kids ? inside(node) : 0;
            const checked = has(node.path);
            return (
              <Box key={node.key} {...foldProps(node.key)} sx={{ position: 'relative', display: 'flex', alignItems: 'center', pl: node.depth * 1.75 }}>
                {Array.from({ length: node.depth }, (_, d) => (
                  <Box key={d} aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: 16 + d * 14, width: '1px', bgcolor: 'divider' }} />
                ))}
                <Box sx={{ width: 32, flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
                  {kids && !matchKeys && (
                    <IconButton size="small" aria-label={open ? t('Collapse {name}', { name: node.leaf }) : t('Expand {name}', { name: node.leaf })} aria-expanded={open} onClick={() => flip(node.key)} sx={{ color: 'text.secondary' }}>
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
                    secondary={within ? t('{n} on this note', { n: num(within) }) : null}
                    sx={{ minWidth: 0, my: 0 }}
                    slotProps={{ primary: { sx: { overflowWrap: 'anywhere', fontWeight: checked ? 600 : 400 } }, secondary: { sx: { color: 'primary.main', fontWeight: 500 } } }}
                  />
                  <Checkbox edge="end" checked={checked} {...picture} sx={{ p: 1 }} />
                </ListItemButton>
              </Box>
            );
          })}
          {!rows.length && !canCreate && (
            <Typography color="textSecondary" sx={{ px: 2, py: 2 }}>
              {query ? t('No labels match.') : t('No labels yet. Type a name to create one.')}
            </Typography>
          )}
        </List>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={() => onSave({ tags: typed ? add(typed) : tags, folder: null })}>
          {t('Save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function toLocalInput(iso) {
  let d = new Date(iso || NaN);
  if (isNaN(d)) d = new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const isEvening = () => new Date().getHours() >= 18; // when "this evening" is over and means tomorrow's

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
    { label: t('In 1 hour'), at: () => new Date(Date.now() + 3600e3) },
    {
      label: isEvening() ? t('Tomorrow evening') : t('This evening'),
      at: () => {
        const d = new Date();
        d.setHours(18, 0, 0, 0);
        if (d < new Date()) d.setDate(d.getDate() + 1);
        return d;
      },
    },
    {
      label: t('Tomorrow 9 AM'),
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
      toast(t('Pick a time in the future'));
      return;
    }
    onSave(d.toISOString());
    if (push !== 'subscribed') {
      const r = await ensurePush();
      if (r !== 'subscribed') toast(r === 'denied' ? t('Notifications are blocked for this site') : t('Reminder saved. Notifications will be set up when you are online.'));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('Remind me')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            {presets.map((p) => (
              <Chip key={p.label} label={p.label} onClick={() => setValue(toLocalInput(p.at().toISOString()))} />
            ))}
          </Stack>
          <TextField
            type="datetime-local"
            label={t('Date and time')}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            // The field's own format depends on the browser, so spell the date out underneath.
            helperText={value && !isNaN(new Date(value)) ? formatDate(new Date(value), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : ' '}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          {push === 'denied' && (
            <Alert severity="warning">{t('Notifications are blocked. Allow them in your browser settings to get reminders.')}</Alert>
          )}
          {push === 'unsupported' && (
            <Alert severity="info">{t("This browser can't show push notifications. Install the app to get reminders.")}</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {note?.reminder_at && (
          <Button color="inherit" onClick={() => onSave(null)} sx={{ mr: 'auto' }}>
            {t('Remove')}
          </Button>
        )}
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={save}>
          {t('Save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// One Share dialog for both ways of sharing: People (named accounts that can view or edit)
// and Link or text (a public read-only link, or the text sent with another app).
export function ShareDialog({ open, tab, onTab, note, onClose, onShareId, onPeopleCount, onLeft }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ pb: 0 }}>{t('Share')}</DialogTitle>
      <Tabs value={tab} onChange={(_, v) => onTab(v)} variant="fullWidth" sx={{ px: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Tab value="people" label={t('People')} icon={<PersonAddAltOutlined />} iconPosition="start" sx={{ minHeight: 48 }} />
        <Tab value="share" label={t('Link or text')} icon={<LinkRounded />} iconPosition="start" sx={{ minHeight: 48 }} />
      </Tabs>
      <DialogContent sx={{ pt: '20px !important' }}>
        {tab === 'people' ? <PeoplePanel open={open} note={note} onCount={onPeopleCount} onLeft={onLeft} /> : <LinkPanel note={note} onShareId={onShareId} />}
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Done')}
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
      toast(e.status === 0 ? t('Creating a link needs an internet connection') : e.message);
    } finally {
      setBusy(false);
    }
  };
  const removeLink = async () => {
    setBusy(true);
    try {
      await Api.unshare(note.id);
      onShareId(null);
      toast(t('Link removed'));
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    await navigator.clipboard?.writeText(url);
    toast(t('Link copied'));
  };
  const nativeShare = async (withLink) => {
    const title = note.title || t('Note');
    try {
      await navigator.share(withLink ? { title, url } : { title, text: [note.title, plainNote(note.content, { links: true }).trim()].filter(Boolean).join('\n\n') });
    } catch {
      /* cancelled */
    }
  };

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="textSecondary">
        {url ? t('Anyone with this link can read this note. It stays up to date as you edit.') : t('Create a public read-only link, or send the text with another app.')}
      </Typography>
      {url && <TextField value={url} slotProps={{ input: { readOnly: true }, htmlInput: { 'aria-label': t('Public link') } }} onFocus={(e) => e.target.select()} fullWidth />}
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
        {url ? (
          <>
            <Button variant="contained" startIcon={<ContentCopy />} onClick={copy}>
              {t('Copy link')}
            </Button>
            {navigator.share && (
              <Button variant="outlined" startIcon={<IosShare />} onClick={() => nativeShare(true)}>
                {t('Share link')}
              </Button>
            )}
          </>
        ) : (
          <Button variant="contained" onClick={createLink} disabled={busy}>
            {busy ? <CircularProgress size={20} /> : t('Create public link')}
          </Button>
        )}
        {navigator.share && (
          <Button variant="outlined" color="inherit" startIcon={<IosShare />} onClick={() => nativeShare(false)}>
            {t('Send as text')}
          </Button>
        )}
      </Stack>
      {url && (
        <Button color="error" startIcon={<LinkOff />} onClick={removeLink} disabled={busy} sx={{ alignSelf: 'flex-start' }}>
          {t('Stop sharing')}
        </Button>
      )}
    </Stack>
  );
}

// Versions of a locked note are encrypted like the note. (One locked with an earlier PIN may not open here.)
async function readable(versions) {
  const texts = await Promise.all(versions.map(readText));
  return versions.flatMap((v, i) => (texts[i] ? [{ ...v, ...textOf(texts[i]) }] : []));
}

export function HistoryDialog({ open, note, onClose, onRestore }) {
  const fullScreen = useMediaQuery('(max-width:600px)');
  const [sel, setSel] = useState(null);
  useResetOn([open, note?.id], () => setSel(null));
  const opts = { keepData: false, onError: (e) => (e.status === 0 ? t('Version history needs an internet connection.') : e.message) };
  // The list only has how each version begins (preview): the whole text comes when one is opened.
  const { data: whole, error: noText } = useLoad(open && !!sel, () => (sel.preview ? Api.version(note.id, sel.id) : sel), [sel?.id], opts);
  const { data: versions = null, error } = useLoad(
    open,
    () =>
      sync()
        .then(() => Api.versions(note.id))
        .then((r) => readable(r.versions || [])),
    [note?.id],
    opts,
  );

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>{sel ? dateTime(sel.created_at) : t('Version history')}</DialogTitle>
      <DialogContent dividers>
        {(error || noText) && <Alert severity="warning">{error || noText}</Alert>}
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
            <Typography variant="h6" color="textPrimary">
              {t('No earlier versions yet')}
            </Typography>
            <Typography variant="body2" sx={{ maxWidth: 320 }}>
              {t('A version is saved as you edit, so you can look back or restore one here later.')}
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
                          label={
                            v.source === 'Clean-up' // of codes that the old editor wrote (Notes-backend app/services/clean_notes.py)
                              ? t('Before Notes tidied the formatting')
                              : v.source.startsWith('Live: ')
                                ? t('Before live editing by {names}', { names: listOf(v.source.slice(6).split(', ')) })
                                : t('Before {name} edited', { name: v.source.replace(/ \(access token\)$/, '') })
                          }
                          sx={{ ml: 1, height: 22, bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', verticalAlign: 'text-bottom' }}
                        />
                      )}
                    </>
                  }
                  secondary={[v.title, oneLine(v.preview || v.content).slice(0, 80)].filter(Boolean).join(' · ')}
                  slotProps={{ secondary: { noWrap: true } }}
                />
              </ListItemButton>
            ))}
          </List>
        )}
        {sel && (
          <>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
              {sel.title || t('Untitled')}
            </Typography>
            {whole ? <Markdown>{whole.content}</Markdown> : !noText && <Skeleton variant="text" sx={{ width: '80%' }} />}
          </>
        )}
      </DialogContent>
      <DialogActions>
        {sel ? (
          <>
            <Button color="inherit" onClick={() => setSel(null)}>
              {t('Back')}
            </Button>
            <Button variant="contained" disabled={!whole} onClick={() => onRestore(whole)}>
              {t('Restore this version')}
            </Button>
          </>
        ) : (
          <Button color="inherit" onClick={onClose}>
            {t('Close')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
