import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Refresh from '@mui/icons-material/Refresh';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Chip, Dialog, DialogActions, DialogTitle, FormControlLabel, Menu, MenuItem, Stack, Switch } from '@mui/material';
import MoreVert from '@mui/icons-material/MoreVert';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutlined';
import { Navigate } from 'react-router-dom';
import TopBar from '../components/TopBar';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { formatBytes, formatDate, dateTime } from '../format';
import { msg, num, t, tn } from '../i18n';
import { initial } from '../people';
import { AdminCards } from '../components/AiCards';
import { useLoad } from '../useReset';

// Validated single-series bar colours (contrast >= 3:1 on each surface).
const BAR = { light: '#c77700', dark: '#c98500' };

function StatTile({ label, value, sub }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: '16px' }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', mt: 0.5, fontSize: { xs: 26, sm: 34 }, overflowWrap: 'anywhere' }}>
        {value}
      </Typography>
      {sub && (
        <Typography variant="caption" color="text.secondary">
          {sub}
        </Typography>
      )}
    </Paper>
  );
}

const shortDate = (d) => formatDate(new Date(`${d}T00:00:00`), { month: 'short', day: 'numeric' });

// unit: the table's column title; counted(n): "3 notes".
function BarChart({ title, data: all, unit, counted }) {
  const theme = useTheme();
  // Small servers have a few busy days in a month, which 30 bars make look like one spike, so they
  // start on the last 7 days. Either range is a tap away.
  const [days, setDays] = useState(() => (all.filter((d) => d.count > 0).length < 5 ? 7 : 30));
  const data = all.slice(-days);
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  // Draw at the real pixel width so axis text stays 12 px on phones instead of being scaled down.
  const box = useRef(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [table]);
  const H = 180;
  const pad = { l: 32, r: 8, t: 12, b: 26 };
  const max = Math.max(1, ...data.map((d) => d.count));
  const niceMax = max <= 4 ? max : Math.ceil(max / 4) * 4;
  const n = data.length || 1;
  const slot = (W - pad.l - pad.r) / n;
  const bw = Math.max(2, Math.min(days <= 7 ? 40 : 18, slot - 2)); // 2px surface gap between bars
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / niceMax);
  const total = data.reduce((a, d) => a + d.count, 0);
  const ink = theme.palette.text.secondary;
  const grid = theme.palette.divider;
  const color = BAR[theme.palette.mode];
  const ticks = niceMax <= 4 ? [...Array(niceMax + 1).keys()] : [0, niceMax / 2, niceMax];

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: '16px' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5, mb: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1, minWidth: 120 }}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mr: 1 }}>
          {t('{total} in {days} days', { total: num(total), days })}
        </Typography>
        <ToggleButtonGroup size="small" exclusive value={days} onChange={(_, v) => v && setDays(v)} aria-label={t('{title} range', { title })} sx={{ mr: 0.5, '& .MuiToggleButton-root': { py: 0.25, px: 1, textTransform: 'none', minHeight: 32 } }}>
          <ToggleButton value={7}>{t('{n}d', { n: 7 })}</ToggleButton>
          <ToggleButton value={30}>{t('{n}d', { n: 30 })}</ToggleButton>
        </ToggleButtonGroup>
        <Button size="small" color="inherit" onClick={() => setTable(!table)}>
          {t(table ? 'Chart' : 'Table')}
        </Button>
      </Box>
      {table ? (
        <Box sx={{ maxHeight: 240, overflow: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t('Date')}</TableCell>
                <TableCell align="right">{unit}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {[...data].reverse().map((d) => (
                <TableRow key={d.date}>
                  <TableCell>{shortDate(d.date)}</TableCell>
                  <TableCell align="right">{num(d.count)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      ) : (
        <Box ref={box} sx={{ position: 'relative', overflow: 'hidden' }}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" style={{ display: 'block' }} role="img" aria-label={t('{title}: {total} over the last {days} days', { title, total: num(total), days })} onMouseLeave={() => setHover(null)}>
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={pad.l} x2={W - pad.r} y1={y(tick)} y2={y(tick)} stroke={grid} strokeWidth="1" />
                <text x={pad.l - 6} y={y(tick) + 4} textAnchor="end" fontSize="12" fill={ink}>
                  {num(tick)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = pad.l + i * slot + (slot - bw) / 2;
              const top = y(d.count);
              const h = H - pad.b - top;
              const r = Math.min(4, bw / 2, h);
              return (
                <g key={d.date}>
                  {d.count > 0 && (
                    <path
                      d={`M${x},${H - pad.b} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${H - pad.b} Z`}
                      fill={color}
                      opacity={hover === null || hover === i ? 1 : 0.45}
                    />
                  )}
                  {/* hit target bigger than the mark */}
                  <rect
                    x={pad.l + i * slot}
                    y={pad.t}
                    width={slot}
                    height={H - pad.t - pad.b}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onTouchStart={() => setHover(i)}
                  />
                </g>
              );
            })}
            {data.length > 0 &&
              [0, Math.floor((data.length - 1) / 2), data.length - 1].map((i) => (
                <text key={i} x={pad.l + i * slot + slot / 2} y={H - 6} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} fontSize="12" fill={ink}>
                  {shortDate(data[i].date)}
                </text>
              ))}
          </svg>
          {hover !== null && data[hover] && (
            <Paper
              elevation={4}
              sx={{
                position: 'absolute',
                top: 0,
                left: `${Math.min(80, Math.max(5, ((pad.l + hover * slot) / W) * 100))}%`,
                transform: 'translateX(-50%)',
                px: 1.25,
                py: 0.5,
                pointerEvents: 'none',
                borderRadius: '8px',
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                {shortDate(data[hover].date)}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {counted(data[hover].count)}
              </Typography>
            </Paper>
          )}
        </Box>
      )}
    </Paper>
  );
}

const BACKUP_STATUS = { queued: msg('queued'), running: msg('running'), success: msg('success'), failed: msg('failed') };

function BackupCard() {
  const [b, setB] = useState(null);
  const [err, setErr] = useState('');
  const [running, setRunning] = useState(false);
  const load = useCallback(() => {
    Api.backups()
      .then((r) => {
        setB(r);
        setErr('');
      })
      .catch((e) => setErr(e.message));
  }, []);
  useEffect(load, [load]);
  const run = async () => {
    setRunning(true);
    try {
      await Api.runBackup();
      setTimeout(load, 2500);
    } catch (e) {
      setErr(e.message);
    } finally {
      setTimeout(() => setRunning(false), 2500);
    }
  };
  const last = b?.last;
  const ok = last?.status === 'success' || last?.status === 'ok' || last?.status === 'done';
  const statusLabel = !last ? t('No backup yet') : ok ? t('Last backup succeeded') : last.status === 'running' ? t('Backup running') : t('Last backup failed');
  return (
    <Paper variant="outlined" sx={{ borderRadius: '16px', p: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
          {t('Backups')}
        </Typography>
        <Button size="small" variant="contained" onClick={run} disabled={running || !b}>
          {t(running ? 'Starting…' : 'Back up now')}
        </Button>
      </Box>
      {err && <Alert severity="warning">{err}</Alert>}
      {!b && !err && <Skeleton variant="text" sx={{ width: '60%' }} />}
      {b && (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            {ok ? <CheckCircleOutline sx={{ color: 'success.main' }} fontSize="small" /> : <ErrorOutline sx={{ color: last ? 'error.main' : 'text.disabled' }} fontSize="small" />}
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {statusLabel}
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary">
            {last?.at ? `${dateTime(last.at)}${last.size ? ` · ${formatBytes(last.size)}` : ''}` : ''}
            {last?.error ? ` · ${last.error}` : ''}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {b.enabled === false ? t('Automatic backups are off') : t('Schedule: Daily at {time} UTC', { time: `${String(b.hour_utc).padStart(2, '0')}:00` })}
            {' · '}
            {b.destination === 'local' ? t('Stored on this server only') : t('Stored on {place}', { place: b.destination })}
          </Typography>
          {b.destination === 'local' && (
            <Box sx={{ mt: 1, p: 1.5, borderRadius: '12px', bgcolor: 'action.hover', display: 'flex', gap: 1.25, alignItems: 'flex-start' }}>
              <InfoOutlined sx={{ color: 'primary.main', mt: '1px' }} fontSize="small" />
              <Typography variant="body2" color="text.secondary">
                {t('Backups are kept on the same server for now. Add off-server storage credentials to protect against losing the server.')}
              </Typography>
            </Box>
          )}
          {b.history?.length > 0 && (
            <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ mt: 1 }}>
              <TableHead>
                <TableRow>
                  <TableCell>{t('When')}</TableCell>
                  <TableCell>{t('Status')}</TableCell>
                  <TableCell align="right">{t('Size')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {b.history.slice(0, 7).map((h, i) => (
                  <TableRow key={i}>
                    <TableCell>{dateTime(h.at)}</TableCell>
                    <TableCell>{t(BACKUP_STATUS[h.status] || h.status)}</TableCell>
                    <TableCell align="right">{h.size ? formatBytes(h.size) : ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </Box>
          )}
        </>
      )}
    </Paper>
  );
}

const ms = (v) => (v == null ? '–' : v < 1000 ? `${Math.round(v)} ms` : `${(v / 1000).toFixed(1)} s`);

function McpCard() {
  const [m, setM] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(null);
  const [rowMenu, setRowMenu] = useState(null);
  const [showErrors, setShowErrors] = useState(false);
  const load = useCallback(() => {
    Api.adminMcp()
      .then((r) => {
        setM(r);
        setErr('');
      })
      .catch((e) => setErr(e.message));
  }, []);
  useEffect(load, [load]);
  const toggle = async () => {
    setBusy(true);
    try {
      setM(await Api.setAdminMcp(!m.enabled));
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const setCards = async (mode) => {
    const before = m;
    setM({ ...m, cards: { ...m.cards, mode } }); // the toggle moves at once; put it back if saving fails
    try {
      setM(await Api.setAdminCards(mode));
    } catch (e) {
      setM(before);
      setErr(e.message);
    }
  };
  const disconnect = async () => {
    const u = ask;
    setAsk(null);
    try {
      await Api.adminDisconnectAi(u.user_id);
      load();
    } catch (e) {
      setErr(e.message);
    }
  };
  return (
    <Paper variant="outlined" sx={{ borderRadius: '16px', p: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1, gap: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
          {t('AI apps (MCP)')}
        </Typography>
        {m && (
          <FormControlLabel
            labelPlacement="start"
            control={<Switch checked={m.enabled} onChange={toggle} disabled={busy || !m.env_enabled} />}
            label={m.enabled ? t('On', { ctx: 'status' }) : t('Off', { ctx: 'status' })}
          />
        )}
      </Box>
      {err && <Alert severity="warning">{err}</Alert>}
      {!m && !err && <Skeleton variant="text" sx={{ width: '60%' }} />}
      {m && (
        <>
          <Typography variant="body2" color="text.secondary">
            {tn(m.calls_24h, '{n} call in the last 24 hours · {week} in 7 days', '{n} calls in the last 24 hours · {week} in 7 days', { week: num(m.calls_7d) })}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere', fontFamily: 'monospace', fontSize: 13 }}>
            {m.server_url}
          </Typography>
          {!m.env_enabled && (
            <Typography variant="body2" color="text.secondary">{t('Turned off with MCP_ENABLED on the server.')}</Typography>
          )}
          {m.errors_24h != null && (
            <>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5 }}>{t('Last 24 hours')}</Typography>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.75 }} aria-label={t('Problems in the last 24 hours')}>
              {[
                [t('Errors'), m.errors_24h, 'error'],
                [t('Rate limited'), m.limited_24h, 'warning'],
                [t('Not allowed'), m.denied_24h, 'default'],
              ].map(([label, n, tone]) => (
                <Chip
                  key={tone}
                  size="small"
                  variant={n ? 'filled' : 'outlined'}
                  color={n ? tone : 'default'}
                  icon={n && tone === 'error' ? <ErrorOutline /> : undefined}
                  label={`${label} · ${num(n || 0)}`}
                />
              ))}
            </Stack>
            </>
          )}
          <AdminCards cards={m.cards} disabled={!m.enabled} onMode={setCards} />
          {m.tools_24h?.length > 0 && (
            <Box sx={{ mt: 1.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{t('Tools')}</Typography>
              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small" aria-label={t('Tool calls in the last 24 hours')}>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ pl: 0 }}>{t('Tool')}</TableCell>
                      <TableCell align="right">{t('Calls')}</TableCell>
                      <TableCell align="right">{t('Errors')}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap', pr: { xs: 0, sm: 2 } }}>{t('Avg')}</TableCell>
                      <TableCell align="right" sx={{ pr: 0, display: { xs: 'none', sm: 'table-cell' } }}>{t('Max')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {[...m.tools_24h]
                      .sort((a, b) => b.calls - a.calls)
                      .map((row) => (
                        <TableRow key={row.tool}>
                          <TableCell sx={{ pl: 0, fontFamily: 'monospace', fontSize: 13, whiteSpace: 'nowrap' }}>{row.tool}</TableCell>
                          <TableCell align="right">{num(row.calls)}</TableCell>
                          <TableCell align="right" sx={{ color: row.errors ? 'error.main' : undefined, fontWeight: row.errors ? 600 : undefined }}>{num(row.errors)}</TableCell>
                          <TableCell align="right" sx={{ whiteSpace: 'nowrap', pr: { xs: 0, sm: 2 } }}>{ms(row.avg_ms)}</TableCell>
                          <TableCell align="right" sx={{ pr: 0, whiteSpace: 'nowrap', display: { xs: 'none', sm: 'table-cell' } }}>{ms(row.max_ms)}</TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </Box>
            </Box>
          )}
          {m.recent_errors?.length > 0 && (
            <Box sx={{ mt: 1.5 }}>
              <Button size="small" color="inherit" onClick={() => setShowErrors(!showErrors)} aria-expanded={showErrors} sx={{ ml: -1 }}>
                {t(showErrors ? 'Hide recent errors ({count})' : 'Show recent errors ({count})', { count: m.recent_errors.length })}
              </Button>
              {showErrors && (
                <List dense disablePadding aria-label={t('Recent errors')}>
                  {m.recent_errors.map((r, i) => (
                    <ListItem key={i} disableGutters sx={{ alignItems: 'flex-start' }}>
                      <ListItemText
                        primary={<Box component="span" sx={{ fontFamily: 'monospace', fontSize: 13 }}>{r.tool}</Box>}
                        secondary={
                          <>
                            {r.summary && <Box component="span" sx={{ display: 'block', color: 'text.primary', overflowWrap: 'anywhere' }}>{r.summary}</Box>}
                            {[r.client_name, dateTime(r.created_at), r.duration_ms != null ? ms(r.duration_ms) : null].filter(Boolean).join(' · ')}
                          </>
                        }
                        slotProps={{ secondary: { component: 'span' } }}
                      />
                    </ListItem>
                  ))}
                </List>
              )}
            </Box>
          )}
          {m.users.length > 0 ? (
            // One row per person so it fits a phone; Disconnect sits in each row's menu.
            <List dense disablePadding sx={{ mt: 0.5 }} aria-label={t('People using AI apps')}>
              {m.users.map((u) => (
                <ListItem
                  key={u.user_id}
                  disableGutters
                  secondaryAction={
                    <IconButton edge="end" aria-label={t('Actions for {name}', { name: `@${u.username}` })} onClick={(e) => setRowMenu({ el: e.currentTarget, u })}>
                      <MoreVert />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={`@${u.username}`}
                    secondary={`${tn(u.connections, '{n} connection', '{n} connections')} · ${tn(u.calls_7d, '{n} call in 7 days', '{n} calls in 7 days')}`}
                  />
                </ListItem>
              ))}
            </List>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{t('No one has connected an AI app yet.')}</Typography>
          )}
        </>
      )}
      <Menu anchorEl={rowMenu?.el} open={!!rowMenu} onClose={() => setRowMenu(null)}>
        <MenuItem
          sx={{ color: 'error.main' }}
          onClick={() => {
            setAsk(rowMenu.u);
            setRowMenu(null);
          }}
        >
          {t('Disconnect all apps and tokens')}
        </MenuItem>
      </Menu>
      <Dialog open={!!ask} onClose={() => setAsk(null)}>
        <DialogTitle>{t("Disconnect all of @{name}'s AI apps and tokens?", { name: ask?.username || '' })}</DialogTitle>
        <DialogActions>
          <Button color="inherit" onClick={() => setAsk(null)}>{t('Cancel')}</Button>
          <Button color="error" variant="contained" onClick={disconnect}>{t('Disconnect')}</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}

const ACTIVITY = {
  signup: msg('@{name} signed up'),
  login: msg('@{name} signed in'),
  note_created: msg('@{name} created a note'),
  note_deleted: msg('@{name} deleted a note'),
  upload: msg('@{name} uploaded a file'),
  share: msg('@{name} shared a note'),
  template_published: msg('@{name} published a template'),
};
const describe = (a) => (ACTIVITY[a.type] ? t(ACTIVITY[a.type], { name: a.username }) : `@${a.username} ${(a.type || '').replace(/_/g, ' ')}`);
// The server's detail in our own words; a published template's is its title.
const DETAILS = {
  note_created: msg('Note created'),
  note_deleted: msg('Note moved to trash'),
  upload: msg('File uploaded'),
};
const detailOf = (a) => (a.type === 'signup' ? '' : DETAILS[a.type] ? t(DETAILS[a.type]) : a.detail);

function ActivityRow({ a }) {
  return (
    <ListItem disableGutters>
      <ListItemAvatar>
        <Avatar sx={{ width: 32, height: 32, fontSize: 14, bgcolor: 'grey.500' }}>{initial(a.username)}</Avatar>
      </ListItemAvatar>
      <ListItemText
        primary={describe(a)}
        secondary={[detailOf(a), dateTime(a.at)].filter(Boolean).join(' · ')}
        slotProps={{ secondary: { noWrap: true } }}
      />
    </ListItem>
  );
}

function ActivityCard() {
  const [items, setItems] = useState(null);
  const [total, setTotal] = useState(0);
  const [all, setAll] = useState(null);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    Api.activity(10, 0)
      .then((r) => {
        setItems(r.activity || []);
        setTotal(r.total || 0);
      })
      .catch((e) => setErr(e.message));
  }, []);
  const loadMore = async () => {
    const offset = all ? all.length : 0;
    const r = await Api.activity(50, offset);
    setAll([...(all || []), ...(r.activity || [])]);
    setMore(!!r.has_more);
  };
  return (
    <Paper variant="outlined" sx={{ borderRadius: '16px', p: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
          {t('Recent activity')}
        </Typography>
        {total > 10 && (
          <Button size="small" onClick={() => (all ? setAll(all) : loadMore())}>
            {t('View all')}
          </Button>
        )}
      </Box>
      {err && <Alert severity="warning">{err}</Alert>}
      {!items && !err && <Skeleton variant="rounded" height={120} sx={{ borderRadius: '12px' }} />}
      <List dense disablePadding>
        {(items || []).map((a, i) => (
          <ActivityRow key={i} a={a} />
        ))}
        {items && !items.length && (
          <Typography variant="body2" color="text.secondary">
            {t('No activity yet.')}
          </Typography>
        )}
      </List>
      <Dialog open={!!all} onClose={() => setAll(null)} fullWidth maxWidth="sm" scroll="paper">
        <DialogTitle>{t('All activity')}</DialogTitle>
        <List dense sx={{ px: 3, overflowY: 'auto' }}>
          {(all || []).map((a, i) => (
            <ActivityRow key={i} a={a} />
          ))}
        </List>
        <DialogActions>
          {more && <Button onClick={loadMore}>{t('Load more')}</Button>}
          <Button onClick={() => setAll(null)}>{t('Close')}</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}

export default function Dashboard({ embedded = false }) {
  const { user } = useAuth();
  const loaded = useLoad(!!user?.is_admin, () => Api.stats(), [user], {
    onError: (e) => (e.status === 0 ? t('The dashboard needs an internet connection.') : e.message),
  });
  const stats = loaded.data || null;
  const { error, reload: load } = loaded;
  if (!user?.is_admin) return <Navigate to="/" replace />;

  return (
    <>
      {!embedded && (
        <TopBar title={t('Dashboard')}>
          <IconButton color="inherit" aria-label={t('Refresh')} onClick={load}>
            <Refresh />
          </IconButton>
        </TopBar>
      )}
      <Box sx={{ p: 2, pb: 6, maxWidth: 900, mx: 'auto', display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr)' }}>
        {error && <Alert severity="warning">{error}</Alert>}
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
          {stats ? (
            <>
              <StatTile label={t('Users')} value={num(stats.users_total)} sub={t('{count} active this week', { count: num(stats.users_active_7d ?? 0) })} />
              <StatTile label={t('Notes')} value={num(stats.notes_total)} />
              <StatTile label={t('Uploads')} value={num(stats.uploads_total)} />
              <StatTile label={t('Storage')} value={formatBytes(stats.storage_used_total || 0)} />
            </>
          ) : (
            !error && [0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={104} sx={{ borderRadius: '16px' }} />)
          )}
        </Box>
        {stats ? (
          <>
            <BarChart title={t('New users')} unit={t('Sign-ups')} counted={(n) => tn(n, '{n} sign-up', '{n} sign-ups')} data={stats.signups_by_day || []} />
            <BarChart title={t('Notes created')} unit={t('Notes')} counted={(n) => tn(n, '{n} note', '{n} notes')} data={stats.notes_by_day || []} />
            <BackupCard />
            <McpCard />
            <ActivityCard />
          </>
        ) : (
          !error && <Skeleton variant="rounded" height={220} sx={{ borderRadius: '16px' }} />
        )}
      </Box>
    </>
  );
}
