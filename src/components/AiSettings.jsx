import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Chip,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Skeleton,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import KeyOutlined from '@mui/icons-material/KeyOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import AddRounded from '@mui/icons-material/AddRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { useNavigate } from 'react-router-dom';
import { Api } from '../api';
import { useNotes } from '../hooks';
import { collectLabels } from '../notes';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import { dateTime, dateOnly } from '../format';
import { CardsBadge, CardsSetting, GrantCards, clientText, rememberCardsAvailable } from './AiCards';

export const SCOPE_LABEL = { 'notes:read': 'Read', 'notes:write': 'Edit', 'notes:trash': 'Trash', 'notes:share': 'Share' };
const SCOPE_TEXT = {
  'notes:read': 'Read your notes',
  'notes:write': 'Create and edit notes',
  'notes:trash': 'Move notes to the trash',
  'notes:share': 'Share notes with people',
};
const TOOL_TEXT = {
  search_notes: 'Searched notes',
  list_notes: 'Listed notes',
  get_note: 'Read a note',
  list_labels: 'Listed labels',
  get_backlinks: 'Looked up backlinks',
  list_versions: 'Looked at history',
  get_version: 'Read an old version',
  list_comments: 'Read comments',
  list_reminders: 'Checked reminders',
  list_templates: 'Listed templates',
  list_trash: 'Looked in the trash',
  create_note: 'Created a note',
  append_to_note: 'Added to a note',
  replace_in_note: 'Edited a note',
  update_note: 'Rewrote a note',
  set_note_properties: 'Changed note properties',
  set_reminder: 'Set a reminder',
  rename_label: 'Renamed a label',
  add_comment: 'Commented on a note',
  resolve_comment: 'Resolved a comment',
  restore_version: 'Restored an old version',
  restore_from_trash: 'Restored a note from the trash',
  upload_image: 'Uploaded an image',
  trash_note: 'Moved notes to the trash',
  share_note: 'Shared a note',
  unshare_note: 'Stopped sharing a note',
  read_resource: 'Read notes',
  get_notes: 'Read notes',
  find_note: 'Looked up a note',
  // Things done from an interactive card in the app.
  ui_open_note: 'Opened a note',
  ui_list_notes: 'Showed more notes',
  ui_toggle_task: 'Ticked a checklist item',
  ui_set_task_due: 'Changed a due date',
  ui_add_task: 'Added a task',
  ui_agenda: 'Looked at another week',
  ui_set_reminder: 'Changed a reminder',
  list_tasks: 'Listed tasks',
  agenda: 'Looked at the agenda',
};
const OUTCOME = { denied: 'not allowed', limited: 'rate limited', error: 'failed', confirm: 'asked to confirm' };

export function ago(iso) {
  if (!iso) return 'never';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)} days ago`;
  return dateOnly(iso);
}

// Written out instead of chips, so nobody has to guess what an outlined or filled chip means.
const SCOPE_VERB = { 'notes:read': 'read', 'notes:write': 'edit', 'notes:trash': 'move to trash', 'notes:share': 'share' };
export function scopeSummary(scopes) {
  const verbs = Object.keys(SCOPE_VERB).filter((s) => scopes.includes(s)).map((s) => SCOPE_VERB[s]);
  if (!verbs.length) return '';
  const list = verbs.length === 1 ? verbs[0] : `${verbs.slice(0, -1).join(', ')} and ${verbs[verbs.length - 1]}`;
  return `Can ${list}`;
}

function ScopeChips({ scopes }) {
  return (
    <Box component="span" sx={{ display: 'block', mt: 0.25, color: 'text.primary' }}>
      {scopeSummary(scopes)}
    </Box>
  );
}

// Which notes a connection can see: every note, or only notes with one of these labels (or a
// label nested under one).
export const limitText = (limit) => (limit?.length ? `Only ${limit.map((l) => l.split('/').join(' › ')).join(', ')}` : 'All your notes');

export function LabelLimitPicker({ value, onChange, disabled }) {
  const notes = useNotes();
  const options = useMemo(() => collectLabels(notes || []).tags.map((t) => t.name), [notes]);
  return (
    <Autocomplete
      multiple
      freeSolo
      options={options}
      value={value}
      disabled={disabled}
      onChange={(_, v) => onChange([...new Map(v.map((x) => [x.trim().toLowerCase(), x.trim()])).values()].filter(Boolean).slice(0, 20))}
      getOptionLabel={(o) => o.split('/').join(' › ')}
      renderValue={(vals, getItemProps) =>
        vals.map((o, i) => {
          const { key, ...rest } = getItemProps({ index: i });
          return <Chip key={key} size="small" icon={<LabelOutlined />} label={o.split('/').join(' › ')} {...rest} />;
        })
      }
      renderInput={(params) => (
        <TextField
          {...params}
          label="Limit to labels"
          placeholder={value.length ? '' : 'All notes'}
          helperText={value.length ? 'It only sees notes with these labels, including labels nested under them.' : 'Leave empty to let it see all your notes.'}
        />
      )}
    />
  );
}

// A permission the app always gets: a tick and words, not a greyed-out switch.
export function AlwaysIncluded() {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: 'text.secondary', fontSize: 14 }}>
      <CheckRounded fontSize="small" color="primary" />
      Always included
    </Box>
  );
}

async function copy(text, toast, what = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    toast?.(what);
  } catch {
    toast?.('Copy failed; select the text and copy it');
  }
}

function CopyField({ label, value, toast, mono = true, sx }) {
  return (
    <TextField
      label={label}
      value={value}
      fullWidth
      sx={sx}
      slotProps={{
        input: {
          readOnly: true,
          sx: mono ? { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 14 } : undefined,
          endAdornment: (
            <InputAdornment position="end">
              <IconButton aria-label={`Copy ${label}`} onClick={() => copy(value, toast)} edge="end">
                <ContentCopyRounded />
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
      onFocus={(e) => e.target.select()}
    />
  );
}

// A command shown in full: it wraps only between words, so an address like notes-mcp.cat2.link
// is never split (browsers would otherwise break after its hyphen).
function CommandBox({ label, value, toast }) {
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.5, ml: 1.75 }}>
        {label}
      </Typography>
      <Box sx={{ position: 'relative', border: 1, borderColor: 'divider', borderRadius: '16px', py: 1.75, pl: 1.75, pr: 6.5 }}>
        <Box
          component="code"
          sx={{ display: 'block', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 14, lineHeight: 1.6, overflowX: 'auto', userSelect: 'all' }}
        >
          {value.split(' ').map((w, i) => (
            <span key={i}>
              {i > 0 && ' '}
              <span style={{ whiteSpace: 'nowrap' }}>{w}</span>
            </span>
          ))}
        </Box>
        <IconButton aria-label={`Copy ${label}`} onClick={() => copy(value, toast)} sx={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)' }}>
          <ContentCopyRounded />
        </IconButton>
      </Box>
    </Box>
  );
}

function useAi(open, online) {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    if (!navigator.onLine) return setError('Connect to the internet to manage AI apps.');
    setError('');
    Api.aiSettings()
      .then((r) => {
        rememberCardsAvailable(r.views_available);
        setS(r);
      })
      .catch((e) => setError(e.message));
  }, [open, online]);
  return [s, setS, error];
}

// Settings › AI apps: the on/off switch, the server address and how to connect.
export function AiSetup({ open, online, toast }) {
  const [s, setS, error] = useAi(open, online);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try {
      setS(await Api.setAiEnabled(!s.enabled));
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };
  if (error) return <Typography color="text.secondary">{error}</Typography>;
  if (!s) return <Skeleton variant="rounded" height={160} />;
  const url = s.server_url;
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <Typography variant="body2" color="text.secondary">
        Let AI assistants like Claude search, read and write your notes through the Model Context Protocol (MCP). You approve each app and choose what it can do.
      </Typography>
      {!s.globally_enabled && <Alert severity="warning">AI app access is turned off on this server by an admin.</Alert>}
      {/* In a Box: Stack zeroes its children's margins, which would undo the full-bleed row. */}
      <Box>
      <List disablePadding sx={{ mx: -3 }}>
        <ListItemButton onClick={toggle} disabled={busy || !online || !s.globally_enabled} sx={{ px: 3, minHeight: 64 }}>
          <ListItemText primary="Allow AI apps" secondary={s.enabled ? 'Connected apps can use your notes' : 'Off: connected apps are blocked'} />
          <Switch edge="end" checked={s.enabled} tabIndex={-1} slotProps={{ input: { 'aria-label': 'Allow AI apps' } }} />
        </ListItemButton>
      </List>
      </Box>
      {!s.enabled && s.globally_enabled && (
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          Turn on Allow AI apps first, then connect an app with the steps below.
        </Typography>
      )}
      {/* While AI apps are off the steps are dimmed and can't be used. */}
      <Stack spacing={2} inert={!s.enabled || undefined} sx={{ opacity: s.enabled ? 1 : 0.45, transition: 'opacity 150ms' }} aria-disabled={!s.enabled}>
      <CopyField label="Server address" value={url} toast={toast} />
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Claude (web, desktop and mobile)</Typography>
        <Typography variant="body2" color="text.secondary" component="ol" sx={{ pl: 2.5, my: 0.5 }}>
          <li>In Claude, open Settings › Connectors and choose Add custom connector.</li>
          <li>Paste the server address above and add it.</li>
          <li>Choose Connect. You'll come back here to approve it.</li>
        </Typography>
      </Box>
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Claude Code</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ my: 0.5 }}>
          Run this, then type /mcp in Claude Code to sign in:
        </Typography>
        <CommandBox label="Command" value={`claude mcp add --transport http notes ${url}`} toast={toast} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Or use an access token instead of signing in: add{' '}
          <Box component="code" sx={{ whiteSpace: 'nowrap', fontSize: 13 }}>--header</Box>{' '}
          <Box component="code" sx={{ whiteSpace: 'nowrap', fontSize: 13 }}>"Authorization: Bearer ntp_…"</Box>.
        </Typography>
      </Box>
      </Stack>
      <CardsSetting s={s} setS={setS} online={online} toast={toast} />
      <Typography variant="body2" color="text.secondary">
        Apps can't read locked notes, delete notes for good or change your account. Every edit an app makes saves a version first, so you can undo it from the note's History.
      </Typography>
    </Stack>
  );
}

// Settings › AI apps › Connected apps
export function ConnectedApps({ open, online, onOpen, refresh }) {
  const [apps, setApps] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    if (!navigator.onLine) return setError('Connect to the internet to see connected apps.');
    setError('');
    Api.aiApps()
      .then((r) => setApps(r.apps || []))
      .catch((e) => setError(e.message));
  }, [open, online, refresh]);
  if (error) return <Typography color="text.secondary">{error}</Typography>;
  if (!apps) return <Skeleton variant="rounded" height={120} />;
  if (!apps.length)
    return (
      <Stack spacing={1.5} sx={{ pt: 1, alignItems: 'center', textAlign: 'center', py: 3 }}>
        <SmartToyOutlined sx={{ fontSize: 48, color: 'text.disabled' }} />
        <Typography sx={{ fontWeight: 500 }}>No apps connected</Typography>
        <Typography variant="body2" color="text.secondary">
          When you connect an AI app like Claude, it shows up here with what it can do and when it last used your notes.
        </Typography>
      </Stack>
    );
  return (
    <List sx={{ mx: -3 }}>
      {apps.map((a) => (
        <ListItemButton key={a.id} onClick={() => onOpen(a)} sx={{ px: 3, alignItems: 'flex-start' }}>
          <ListItemIcon sx={{ mt: 1 }}>
            <SmartToyOutlined />
          </ListItemIcon>
          <ListItemText
            primary={
              <>
                {a.name}
                <CardsBadge grant={a} />
              </>
            }
            secondary={
              <>
                {clientText(a) && (
                  <>
                    {clientText(a)}
                    <br />
                  </>
                )}
                Connected {dateOnly(a.created_at)} · used {ago(a.last_used_at)}
                <br />
                {a.label_limit?.length > 0 && (
                  <>
                    {limitText(a.label_limit)}
                    <br />
                  </>
                )}
                <ScopeChips scopes={a.scopes} />
              </>
            }
            slotProps={{ secondary: { component: 'span' } }}
          />
          <ChevronRight color="action" sx={{ mt: 1.5 }} />
        </ListItemButton>
      ))}
    </List>
  );
}

// One connected app or token: what it can do, its recent activity, disconnect.
export function AppDetail({ grant, online, onDone, toast }) {
  const navigate = useNavigate();
  const [act, setAct] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [limit, setLimit] = useState(null);
  const [editLimit, setEditLimit] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setLimit(grant?.label_limit || null);
  }, [grant]);
  const saveLimit = async () => {
    setSaving(true);
    try {
      const r = await Api.updateAiGrant(grant.id, { label_limit: editLimit.length ? editLimit : null });
      setLimit(r?.label_limit ?? (editLimit.length ? editLimit : null));
      setEditLimit(null);
      toast(editLimit.length ? 'Limited to those labels' : 'It can see all your notes again');
    } catch (e) {
      toast(e.message);
    } finally {
      setSaving(false);
    }
  };
  useEffect(() => {
    if (!grant) return;
    setAct(null);
    Api.aiActivity(grant.id)
      .then((r) => setAct(r.activity || []))
      .catch((e) => setError(e.message));
  }, [grant]);
  if (!grant) return null;
  const pat = grant.kind === 'pat';
  const disconnect = async () => {
    try {
      await Api.disconnectAi(grant.id);
      toast(pat ? 'Token revoked' : `${grant.name} disconnected`);
      onDone();
    } catch (e) {
      toast(e.message);
    }
  };
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <Box>
        <Typography variant="body2" color="text.secondary">
          {pat ? 'Created' : 'Connected'} {dateTime(grant.created_at)} · last used {ago(grant.last_used_at)}
          {grant.expires_at ? ` · expires ${dateOnly(grant.expires_at)}` : ''}
          {clientText(grant) ? ` · ${clientText(grant)}` : ''}
        </Typography>
      </Box>
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>It can</Typography>
        {grant.scopes.filter((s) => SCOPE_TEXT[s]).map((s) => (
          <Typography key={s} variant="body2">• {SCOPE_TEXT[s]}</Typography>
        ))}
      </Box>
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>Notes it can see</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="body2" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{limitText(limit)}</Typography>
          <Button size="small" onClick={() => setEditLimit(limit || [])} disabled={!online}>Change</Button>
        </Box>
      </Box>
      <GrantCards grant={grant} online={online} toast={toast} />
      <Dialog open={!!editLimit} onClose={() => setEditLimit(null)} fullWidth maxWidth="xs">
        <DialogTitle>Notes {grant.name} can see</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1 }}>{editLimit && <LabelLimitPicker value={editLimit} onChange={setEditLimit} />}</Box>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setEditLimit(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveLimit} disabled={saving}>Save</Button>
        </DialogActions>
      </Dialog>
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Recent activity</Typography>
        {error && <Typography variant="body2" color="text.secondary">{error}</Typography>}
        {!act && !error && <Skeleton variant="rounded" height={80} sx={{ mt: 1 }} />}
        {act && !act.length && <Typography variant="body2" color="text.secondary">Nothing yet.</Typography>}
        {act && act.length > 0 && (
          <List dense sx={{ mx: -3 }}>
            {act.map((r) => (
              <ListItem
                key={r.id}
                sx={{ px: 3 }}
                secondaryAction={
                  r.note_ids.length === 1 && r.outcome === 'ok' ? (
                    <Button size="small" onClick={() => navigate(`/note/${r.note_ids[0]}`)}>Open</Button>
                  ) : null
                }
              >
                <ListItemText
                  primary={(TOOL_TEXT[r.tool] || r.tool) + (r.count > 1 && r.kind !== 'read' ? ` (${r.count})` : '') + (r.from_card ? ' · from a card' : '') + (OUTCOME[r.outcome] ? ` · ${OUTCOME[r.outcome]}` : '')}
                  secondary={dateTime(r.created_at) + (r.duration_ms != null ? ` · ${r.duration_ms < 1000 ? `${Math.round(r.duration_ms)} ms` : `${(r.duration_ms / 1000).toFixed(1)} s`}` : '')}
                  slotProps={{ primary: { sx: { color: r.outcome === 'ok' ? 'text.primary' : 'text.secondary' } } }}
                />
              </ListItem>
            ))}
          </List>
        )}
      </Box>
      <Button color="error" variant="outlined" onClick={() => setConfirm(true)} disabled={!online} sx={{ alignSelf: 'flex-start' }}>
        {pat ? 'Revoke token' : 'Disconnect'}
      </Button>
      <Dialog open={confirm} onClose={() => setConfirm(false)} fullWidth maxWidth="xs">
        <DialogTitle>{pat ? `Revoke “${grant.name}”?` : `Disconnect ${grant.name}?`}</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            {pat ? 'Anything using this token stops working right away.' : 'It loses access to your notes right away. You can connect it again later.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirm(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={disconnect}>{pat ? 'Revoke' : 'Disconnect'}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

// Settings › AI apps › Access tokens
export function AccessTokens({ open, online, onOpen, toast, refresh }) {
  const [tokens, setTokens] = useState(null);
  const [error, setError] = useState('');
  const [create, setCreate] = useState(false);
  const [form, setForm] = useState({ name: '', days: 90, limit: [], scopes: { 'notes:read': true, 'notes:write': false, 'notes:trash': false, 'notes:share': false } });
  const [made, setMade] = useState(null);
  const [formError, setFormError] = useState('');
  const load = () => {
    if (!navigator.onLine) return setError('Connect to the internet to manage access tokens.');
    setError('');
    Api.aiTokens()
      .then((r) => setTokens(r.tokens || []))
      .catch((e) => setError(e.message));
  };
  useEffect(() => {
    if (open) load();
  }, [open, online, refresh]);
  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    try {
      const scopes = Object.entries(form.scopes).filter(([, on]) => on).map(([s]) => s);
      const r = await Api.createAiToken({ name: form.name.trim(), days: form.days, scopes, ...(form.limit.length ? { label_limit: form.limit } : {}) });
      setMade(r);
      setCreate(false);
      setForm({ ...form, name: '', limit: [] });
      load();
    } catch (err) {
      setFormError(err.message);
    }
  };
  return (
    <Stack spacing={1.5} sx={{ pt: 1 }}>
      <Typography variant="body2" color="text.secondary">
        For apps and scripts that can't sign in on their own, such as Claude Code with a fixed header. Treat a token like a password.
      </Typography>
      <Button startIcon={<AddRounded />} variant="contained" onClick={() => setCreate(true)} disabled={!online} sx={{ alignSelf: 'flex-start' }}>
        New token
      </Button>
      {error && <Typography color="text.secondary">{error}</Typography>}
      {!tokens && !error && <Skeleton variant="rounded" height={80} />}
      {tokens && !tokens.length && <Typography color="text.secondary">No access tokens.</Typography>}
      {tokens && tokens.length > 0 && (
        <Box>
        <List sx={{ mx: -3 }}>
          {tokens.map((t) => (
            <ListItemButton key={t.id} onClick={() => onOpen(t)} sx={{ px: 3, alignItems: 'flex-start' }}>
              <ListItemIcon sx={{ mt: 1 }}>
                <KeyOutlined />
              </ListItemIcon>
              <ListItemText
                primary={t.name}
                secondary={
                  <>
                    <Box component="span" sx={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>{t.prefix}…</Box> · used {ago(t.last_used_at)} · expires {dateOnly(t.expires_at)}
                    <br />
                    {t.label_limit?.length > 0 && (
                      <>
                        {limitText(t.label_limit)}
                        <br />
                      </>
                    )}
                    <ScopeChips scopes={t.scopes} />
                  </>
                }
                slotProps={{ secondary: { component: 'span' } }}
              />
              <ChevronRight color="action" sx={{ mt: 1.5 }} />
            </ListItemButton>
          ))}
        </List>
        </Box>
      )}

      <Dialog open={create} onClose={() => setCreate(false)} fullWidth maxWidth="xs">
        <DialogTitle>New access token</DialogTitle>
        <DialogContent>
          <Stack spacing={2} component="form" id="token-form" onSubmit={submit} sx={{ pt: 1 }}>
            {formError && <Alert severity="error">{formError}</Alert>}
            <TextField label="Name" placeholder="e.g. Claude Code on laptop" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus />
            <TextField select label="Expires after" value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}>
              <MenuItem value={30}>30 days</MenuItem>
              <MenuItem value={90}>90 days</MenuItem>
              <MenuItem value={365}>1 year</MenuItem>
            </TextField>
            <LabelLimitPicker value={form.limit} onChange={(limit) => setForm({ ...form, limit })} />
            <List disablePadding sx={{ mx: -1 }}>
              {Object.keys(SCOPE_TEXT).map((s) => (
                <ListItem key={s} disablePadding sx={{ px: 1, minHeight: 48 }} secondaryAction={
                  s === 'notes:read' ? <AlwaysIncluded /> :
                  <Switch edge="end" checked={!!form.scopes[s]} onChange={(e) => setForm({ ...form, scopes: { ...form.scopes, [s]: e.target.checked } })} slotProps={{ input: { 'aria-label': SCOPE_TEXT[s] } }} />
                }>
                  <ListItemText primary={SCOPE_TEXT[s]} />
                </ListItem>
              ))}
            </List>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setCreate(false)}>Cancel</Button>
          <Button type="submit" form="token-form" variant="contained" disabled={!form.name.trim()}>Create</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!made} fullWidth maxWidth="xs">
        <DialogTitle>Copy your token</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Alert severity="warning">You won't see this token again. Store it somewhere safe.</Alert>
            {made && <CopyField label={made.name} value={made.token} toast={toast} />}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setMade(null)}>Done</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
