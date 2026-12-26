import { useMemo, useState } from 'react';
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
import { useLoad, useResetOn } from '../useReset';
import { addLabel, collectLabels, typedLabel } from '../notes';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import { dateTime, dateOnly } from '../format';
import { aside, msg, num, t, tn, tx } from '../i18n';
import { CardsBadge, CardsSetting, GrantCards } from './AiCards';
import { clientText, rememberCardsAvailable } from './aiCardsState';
import { ago, limitText, SCOPE_TEXT, scopeSummary, usedText } from './aiApps';

const TOOL_TEXT = {
  search_notes: msg('Searched notes'),
  list_notes: msg('Listed notes'),
  get_note: msg('Read a note'),
  list_labels: msg('Listed labels'),
  get_backlinks: msg('Looked up backlinks'),
  list_versions: msg('Looked at history'),
  get_version: msg('Read an old version'),
  list_comments: msg('Read comments'),
  list_reminders: msg('Checked reminders'),
  list_templates: msg('Listed templates'),
  list_trash: msg('Looked in the trash'),
  create_note: msg('Created a note'),
  append_to_note: msg('Added to a note'),
  replace_in_note: msg('Edited a note'),
  update_note: msg('Rewrote a note'),
  set_note_properties: msg('Changed note properties'),
  set_reminder: msg('Set a reminder'),
  rename_label: msg('Renamed a label'),
  add_comment: msg('Commented on a note'),
  resolve_comment: msg('Resolved a comment'),
  restore_version: msg('Restored an old version'),
  restore_from_trash: msg('Restored a note from the trash'),
  upload_image: msg('Uploaded an image'),
  trash_note: msg('Moved notes to the trash'),
  share_note: msg('Shared a note'),
  unshare_note: msg('Stopped sharing a note'),
  read_resource: msg('Read notes'),
  get_notes: msg('Read notes'),
  find_note: msg('Looked up a note'),
  // Things done from an interactive card in the app.
  ui_open_note: msg('Opened a note'),
  ui_list_notes: msg('Showed more notes'),
  ui_toggle_task: msg('Ticked a checklist item'),
  ui_set_task_due: msg('Changed a due date'),
  ui_add_task: msg('Added a task'),
  ui_agenda: msg('Looked at another week'),
  ui_set_reminder: msg('Changed a reminder'),
  list_tasks: msg('Listed tasks'),
  agenda: msg('Looked at the agenda'),
};
const OUTCOME = { denied: msg('not allowed'), limited: msg('rate limited'), error: msg('failed'), confirm: msg('asked to confirm') };

// Written out instead of chips, so nobody has to guess what an outlined or filled chip means.

function ScopeChips({ scopes }) {
  return (
    <Box component="span" sx={{ display: 'block', mt: 0.25, color: 'text.primary' }}>
      {scopeSummary(scopes)}
    </Box>
  );
}

// Which notes a connection can see: every note, or only notes with one of these labels (or a
// label nested under one).

export function LabelLimitPicker({ value, onChange, disabled }) {
  const notes = useNotes();
  const options = useMemo(() => collectLabels(notes || []).tags.map((tag) => tag.name), [notes]);
  return (
    <Autocomplete
      multiple
      freeSolo
      options={options}
      value={value}
      disabled={disabled}
      onChange={(_, v) => onChange(v.reduce((all, x) => addLabel(all, options.includes(x) ? x : typedLabel(x)), []).slice(0, 20))}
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
          label={t('Limit to labels')}
          placeholder={value.length ? '' : t('All notes')}
          helperText={value.length ? t('It only sees notes with these labels, including labels nested under them.') : t('Leave empty to let it see all your notes.')}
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
      {t('Always included')}
    </Box>
  );
}

async function copy(text, toast, what = t('Copied')) {
  try {
    await navigator.clipboard.writeText(text);
    toast?.(what);
  } catch {
    toast?.(t('Copy failed; select the text and copy it'));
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
              <IconButton aria-label={t('Copy {name}', { name: label })} onClick={() => copy(value, toast)} edge="end">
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
        <IconButton aria-label={t('Copy {name}', { name: label })} onClick={() => copy(value, toast)} sx={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)' }}>
          <ContentCopyRounded />
        </IconButton>
      </Box>
    </Box>
  );
}

function useAi(open, online) {
  const { data: s = null, setData: setS, error } = useLoad(
    open && online,
    () =>
      Api.aiSettings().then((r) => {
        rememberCardsAvailable(r.views_available);
        return r;
      }),
    [],
  );
  return [s, setS, open && !online ? t('Connect to the internet to manage AI apps.') : error];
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
        {t('Let AI assistants like Claude search, read and write your notes through the Model Context Protocol (MCP). You approve each app and choose what it can do.')}
      </Typography>
      {!s.globally_enabled && <Alert severity="warning">{t('AI app access is turned off on this server by an admin.')}</Alert>}
      {/* In a Box: Stack zeroes its children's margins, which would undo the full-bleed row. */}
      <Box>
      <List disablePadding sx={{ mx: -3 }}>
        <ListItemButton onClick={toggle} disabled={busy || !online || !s.globally_enabled} sx={{ px: 3, minHeight: 64 }}>
          <ListItemText primary={t('Allow AI apps')} secondary={s.enabled ? t('Connected apps can use your notes') : t('Off: connected apps are blocked')} />
          <Switch edge="end" checked={s.enabled} tabIndex={-1} slotProps={{ input: { 'aria-label': t('Allow AI apps') } }} />
        </ListItemButton>
      </List>
      </Box>
      {!s.enabled && s.globally_enabled && (
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          {t('Turn on Allow AI apps first, then connect an app with the steps below.')}
        </Typography>
      )}
      {/* While AI apps are off the steps are dimmed and can't be used. */}
      <Stack spacing={2} inert={!s.enabled || undefined} sx={{ opacity: s.enabled ? 1 : 0.45, transition: 'opacity 150ms' }} aria-disabled={!s.enabled}>
      <CopyField label={t('Server address')} value={url} toast={toast} />
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{t('Claude (web, desktop and mobile)')}</Typography>
        <Typography variant="body2" color="text.secondary" component="ol" sx={{ pl: 2.5, my: 0.5 }}>
          <li>{t('In Claude, open Settings › Connectors and choose Add custom connector.')}</li>
          <li>{t('Paste the server address above and add it.')}</li>
          <li>{t("Choose Connect. You'll come back here to approve it.")}</li>
        </Typography>
      </Box>
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Claude Code</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ my: 0.5 }}>
          {t('Run this, then type /mcp in Claude Code to sign in:')}
        </Typography>
        <CommandBox label={t('Command')} value={`claude mcp add --transport http notes ${url}`} toast={toast} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {tx('Or use an access token instead of signing in: add <code>--header</code> <code>"Authorization: Bearer ntp_…"</code>.', {
            code: (c) => <Box component="code" sx={{ whiteSpace: 'nowrap', fontSize: 13 }}>{c}</Box>,
          })}
        </Typography>
      </Box>
      </Stack>
      <CardsSetting s={s} setS={setS} online={online} toast={toast} />
      <Typography variant="body2" color="text.secondary">
        {t("Apps can't read locked notes, delete notes for good or change your account. Every edit an app makes saves a version first, so you can undo it from the note's History.")}
      </Typography>
    </Stack>
  );
}

// Settings › AI apps › Connected apps
export function ConnectedApps({ open, online, onOpen, refresh }) {
  const loaded = useLoad(open && online, () => Api.aiApps().then((r) => r.apps || []), [refresh]);
  const apps = loaded.data || null;
  const error = open && !online ? t('Connect to the internet to see connected apps.') : loaded.error;
  if (error) return <Typography color="text.secondary">{error}</Typography>;
  if (!apps) return <Skeleton variant="rounded" height={120} />;
  if (!apps.length)
    return (
      <Stack spacing={1.5} sx={{ pt: 1, alignItems: 'center', textAlign: 'center', py: 3 }}>
        <SmartToyOutlined sx={{ fontSize: 48, color: 'text.disabled' }} />
        <Typography sx={{ fontWeight: 500 }}>{t('No apps connected')}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t('When you connect an AI app like Claude, it shows up here with what it can do and when it last used your notes.')}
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
                {t('Connected {date}', { date: dateOnly(a.created_at) })} · {usedText(a.last_used_at)}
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
  const [confirm, setConfirm] = useState(false);
  const [limit, setLimit] = useState(null);
  const [editLimit, setEditLimit] = useState(null);
  const [saving, setSaving] = useState(false);
  useResetOn([grant], () => setLimit(grant?.label_limit || null));
  const saveLimit = async () => {
    setSaving(true);
    try {
      const r = await Api.updateAiGrant(grant.id, { label_limit: editLimit.length ? editLimit : null });
      setLimit(r?.label_limit ?? (editLimit.length ? editLimit : null));
      setEditLimit(null);
      toast(editLimit.length ? t('Limited to those labels') : t('It can see all your notes again'));
    } catch (e) {
      toast(e.message);
    } finally {
      setSaving(false);
    }
  };
  const activity = useLoad(!!grant, () => Api.aiActivity(grant.id).then((r) => r.activity || []), [grant], { keepData: false });
  const act = activity.data || null;
  const error = activity.error;
  if (!grant) return null;
  const pat = grant.kind === 'pat';
  const disconnect = async () => {
    try {
      await Api.disconnectAi(grant.id);
      toast(pat ? t('Token revoked') : t('{name} disconnected', { name: grant.name }));
      onDone();
    } catch (e) {
      toast(e.message);
    }
  };
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <Box>
        <Typography variant="body2" color="text.secondary">
          {pat ? t('Created {date}', { date: dateTime(grant.created_at) }) : t('Connected {date}', { date: dateTime(grant.created_at) })}
          {' · '}
          {grant.last_used_at ? t('last used {when}', { when: ago(grant.last_used_at) }) : t('last used never')}
          {grant.expires_at ? ` · ${t('expires {date}', { date: dateOnly(grant.expires_at) })}` : ''}
          {clientText(grant) ? ` · ${clientText(grant)}` : ''}
        </Typography>
      </Box>
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>{t('It can')}</Typography>
        {grant.scopes.filter((s) => SCOPE_TEXT[s]).map((s) => (
          <Typography key={s} variant="body2">• {t(SCOPE_TEXT[s])}</Typography>
        ))}
      </Box>
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>{t('Notes it can see')}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="body2" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{limitText(limit)}</Typography>
          <Button size="small" onClick={() => setEditLimit(limit || [])} disabled={!online}>{t('Change')}</Button>
        </Box>
      </Box>
      <GrantCards grant={grant} online={online} toast={toast} />
      <Dialog open={!!editLimit} onClose={() => setEditLimit(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('Notes {name} can see', { name: grant.name })}</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1 }}>{editLimit && <LabelLimitPicker value={editLimit} onChange={setEditLimit} />}</Box>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setEditLimit(null)}>{t('Cancel')}</Button>
          <Button variant="contained" onClick={saveLimit} disabled={saving}>{t('Save')}</Button>
        </DialogActions>
      </Dialog>
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{t('Recent activity')}</Typography>
        {error && <Typography variant="body2" color="text.secondary">{error}</Typography>}
        {!act && !error && <Skeleton variant="rounded" height={80} sx={{ mt: 1 }} />}
        {act && !act.length && <Typography variant="body2" color="text.secondary">{t('Nothing yet.')}</Typography>}
        {act && act.length > 0 && (
          <List dense sx={{ mx: -3 }}>
            {act.map((r) => (
              <ListItem
                key={r.id}
                sx={{ px: 3 }}
                secondaryAction={
                  r.note_ids.length === 1 && r.outcome === 'ok' ? (
                    <Button size="small" onClick={() => navigate(`/note/${r.note_ids[0]}`)}>{t('Open')}</Button>
                  ) : null
                }
              >
                <ListItemText
                  primary={(r.count > 1 && r.kind !== 'read' ? aside(t(TOOL_TEXT[r.tool] || r.tool), num(r.count)) : t(TOOL_TEXT[r.tool] || r.tool)) + (r.from_card ? ` · ${t('from a card')}` : '') + (OUTCOME[r.outcome] ? ` · ${t(OUTCOME[r.outcome])}` : '')}
                  secondary={dateTime(r.created_at) + (r.duration_ms != null ? ` · ${r.duration_ms < 1000 ? `${Math.round(r.duration_ms)} ms` : `${(r.duration_ms / 1000).toFixed(1)} s`}` : '')}
                  slotProps={{ primary: { sx: { color: r.outcome === 'ok' ? 'text.primary' : 'text.secondary' } } }}
                />
              </ListItem>
            ))}
          </List>
        )}
      </Box>
      <Button color="error" variant="outlined" onClick={() => setConfirm(true)} disabled={!online} sx={{ alignSelf: 'flex-start' }}>
        {pat ? t('Revoke token') : t('Disconnect')}
      </Button>
      <Dialog open={confirm} onClose={() => setConfirm(false)} fullWidth maxWidth="xs">
        <DialogTitle>{pat ? t('Revoke “{name}”?', { name: grant.name }) : t('Disconnect {name}?', { name: grant.name })}</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            {pat ? t('Anything using this token stops working right away.') : t('It loses access to your notes right away. You can connect it again later.')}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirm(false)}>{t('Cancel')}</Button>
          <Button color="error" variant="contained" onClick={disconnect}>{pat ? t('Revoke') : t('Disconnect')}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

// Settings › AI apps › Access tokens
export function AccessTokens({ open, online, onOpen, toast, refresh }) {
  const [create, setCreate] = useState(false);
  const [form, setForm] = useState({ name: '', days: 90, limit: [], scopes: { 'notes:read': true, 'notes:write': false, 'notes:trash': false, 'notes:share': false } });
  const [made, setMade] = useState(null);
  const [formError, setFormError] = useState('');
  const loaded = useLoad(open && online, () => Api.aiTokens().then((r) => r.tokens || []), [refresh]);
  const tokens = loaded.data || null;
  const error = open && !online ? t('Connect to the internet to manage access tokens.') : loaded.error;
  const load = loaded.reload;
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
        {t("For apps and scripts that can't sign in on their own, such as Claude Code with a fixed header. Treat a token like a password.")}
      </Typography>
      <Button startIcon={<AddRounded />} variant="contained" onClick={() => setCreate(true)} disabled={!online} sx={{ alignSelf: 'flex-start' }}>
        {t('New token')}
      </Button>
      {error && <Typography color="text.secondary">{error}</Typography>}
      {!tokens && !error && <Skeleton variant="rounded" height={80} />}
      {tokens && !tokens.length && <Typography color="text.secondary">{t('No access tokens.')}</Typography>}
      {tokens && tokens.length > 0 && (
        <Box>
        <List sx={{ mx: -3 }}>
          {tokens.map((token) => (
            <ListItemButton key={token.id} onClick={() => onOpen(token)} sx={{ px: 3, alignItems: 'flex-start' }}>
              <ListItemIcon sx={{ mt: 1 }}>
                <KeyOutlined />
              </ListItemIcon>
              <ListItemText
                primary={token.name}
                secondary={
                  <>
                    <Box component="span" sx={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>{token.prefix}…</Box> · {usedText(token.last_used_at)} · {t('expires {date}', { date: dateOnly(token.expires_at) })}
                    <br />
                    {token.label_limit?.length > 0 && (
                      <>
                        {limitText(token.label_limit)}
                        <br />
                      </>
                    )}
                    <ScopeChips scopes={token.scopes} />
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
        <DialogTitle>{t('New access token')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} component="form" id="token-form" onSubmit={submit} sx={{ pt: 1 }}>
            {formError && <Alert severity="error">{formError}</Alert>}
            <TextField label={t('Name')} placeholder={t('e.g. Claude Code on laptop')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus />
            <TextField select label={t('Expires after')} value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}>
              <MenuItem value={30}>{tn(30, '{n} day', '{n} days')}</MenuItem>
              <MenuItem value={90}>{tn(90, '{n} day', '{n} days')}</MenuItem>
              <MenuItem value={365}>{tn(1, '{n} year', '{n} years')}</MenuItem>
            </TextField>
            <LabelLimitPicker value={form.limit} onChange={(limit) => setForm({ ...form, limit })} />
            <List disablePadding sx={{ mx: -1 }}>
              {Object.keys(SCOPE_TEXT).map((s) => (
                <ListItem key={s} disablePadding sx={{ px: 1, minHeight: 48 }} secondaryAction={
                  s === 'notes:read' ? <AlwaysIncluded /> :
                  <Switch edge="end" checked={!!form.scopes[s]} onChange={(e) => setForm({ ...form, scopes: { ...form.scopes, [s]: e.target.checked } })} slotProps={{ input: { 'aria-label': t(SCOPE_TEXT[s]) } }} />
                }>
                  <ListItemText primary={t(SCOPE_TEXT[s])} />
                </ListItem>
              ))}
            </List>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setCreate(false)}>{t('Cancel')}</Button>
          <Button type="submit" form="token-form" variant="contained" disabled={!form.name.trim()}>{t('Create')}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!made} fullWidth maxWidth="xs">
        <DialogTitle>{t('Copy your token')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Alert severity="warning">{t("You won't see this token again. Store it somewhere safe.")}</Alert>
            {made && <CopyField label={made.name} value={made.token} toast={toast} />}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setMade(null)}>{t('Done')}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
