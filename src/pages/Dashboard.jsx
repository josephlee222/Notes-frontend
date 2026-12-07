import { useCallback, useEffect, useState } from 'react';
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
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Refresh from '@mui/icons-material/Refresh';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutlined';
import { Navigate } from 'react-router-dom';
import TopBar from '../components/TopBar';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { formatBytes } from '../format';

// Validated single-series bar colours (contrast >= 3:1 on each surface).
const BAR = { light: '#c77700', dark: '#c98500' };

function StatTile({ label, value, sub }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: '16px' }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', mt: 0.5 }}>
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

const shortDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString([], { month: 'short', day: 'numeric' });

function BarChart({ title, data, unit }) {
  const theme = useTheme();
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const W = 640;
  const H = 180;
  const pad = { l: 28, r: 8, t: 12, b: 22 };
  const max = Math.max(1, ...data.map((d) => d.count));
  const niceMax = max <= 4 ? max : Math.ceil(max / 4) * 4;
  const n = data.length || 1;
  const slot = (W - pad.l - pad.r) / n;
  const bw = Math.max(2, Math.min(18, slot - 2)); // 2px surface gap between bars
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / niceMax);
  const total = data.reduce((a, d) => a + d.count, 0);
  const ink = theme.palette.text.secondary;
  const grid = theme.palette.divider;
  const color = BAR[theme.palette.mode];
  const ticks = niceMax <= 4 ? [...Array(niceMax + 1).keys()] : [0, niceMax / 2, niceMax];

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: '16px' }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', mb: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mr: 1 }}>
          {total} in 30 days
        </Typography>
        <Button size="small" color="inherit" onClick={() => setTable(!table)}>
          {table ? 'Chart' : 'Table'}
        </Button>
      </Box>
      {table ? (
        <Box sx={{ maxHeight: 240, overflow: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell align="right">{unit}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {[...data].reverse().map((d) => (
                <TableRow key={d.date}>
                  <TableCell>{shortDate(d.date)}</TableCell>
                  <TableCell align="right">{d.count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      ) : (
        <Box sx={{ position: 'relative' }}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${title}: ${total} over the last 30 days`} onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={grid} strokeWidth="1" />
                <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill={ink}>
                  {t}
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
                <text key={i} x={pad.l + i * slot + slot / 2} y={H - 6} textAnchor="middle" fontSize="11" fill={ink}>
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
                {data[hover].count} {unit.toLowerCase()}
              </Typography>
            </Paper>
          )}
        </Box>
      )}
    </Paper>
  );
}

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
  const statusLabel = !last ? 'No backup yet' : ok ? 'Last backup succeeded' : last.status === 'running' ? 'Backup running' : 'Last backup failed';
  return (
    <Paper variant="outlined" sx={{ borderRadius: '16px', p: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
          Backups
        </Typography>
        <Button size="small" variant="contained" onClick={run} disabled={running || !b}>
          {running ? 'Starting…' : 'Back up now'}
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
            {last?.at ? `${new Date(last.at).toLocaleString()}${last.size ? ` · ${formatBytes(last.size)}` : ''}` : ''}
            {last?.error ? ` · ${last.error}` : ''}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {b.enabled === false ? 'Automatic backups are off' : `Schedule: ${b.schedule || 'nightly'}`} · Stored on {b.destination === 'local' ? 'this server only' : b.destination}
          </Typography>
          {b.destination === 'local' && (
            <Alert severity="info" sx={{ mt: 1 }}>
              Backups are kept on the same server for now. Add off-server storage credentials to protect against losing the server.
            </Alert>
          )}
          {b.history?.length > 0 && (
            <Table size="small" sx={{ mt: 1 }}>
              <TableHead>
                <TableRow>
                  <TableCell>When</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Size</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {b.history.slice(0, 7).map((h, i) => (
                  <TableRow key={i}>
                    <TableCell>{new Date(h.at).toLocaleString()}</TableCell>
                    <TableCell>{h.status}</TableCell>
                    <TableCell align="right">{h.size ? formatBytes(h.size) : ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </>
      )}
    </Paper>
  );
}

const ACTIVITY = {
  signup: 'signed up',
  login: 'signed in',
  note_created: 'created a note',
  upload: 'uploaded a file',
  share: 'shared a note',
};

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    Api.stats()
      .then(setStats)
      .catch((e) => setError(e.status === 0 ? 'The dashboard needs an internet connection.' : e.message));
  }, []);
  useEffect(() => {
    if (user?.is_admin) load();
  }, [user, load]);
  if (!user?.is_admin) return <Navigate to="/" replace />;

  return (
    <>
      <TopBar title="Dashboard">
        <IconButton color="inherit" aria-label="Refresh" onClick={load}>
          <Refresh />
        </IconButton>
      </TopBar>
      <Box sx={{ p: 2, pb: 6, maxWidth: 900, mx: 'auto', display: 'grid', gap: 2 }}>
        {error && <Alert severity="warning">{error}</Alert>}
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
          {stats ? (
            <>
              <StatTile label="Users" value={stats.users_total} sub={`${stats.users_active_7d ?? 0} active this week`} />
              <StatTile label="Notes" value={stats.notes_total} />
              <StatTile label="Uploads" value={stats.uploads_total} />
              <StatTile label="Storage" value={formatBytes(stats.storage_used_total || 0)} />
            </>
          ) : (
            !error && [0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={104} sx={{ borderRadius: '16px' }} />)
          )}
        </Box>
        {stats ? (
          <>
            <BarChart title="New users" unit="Sign-ups" data={stats.signups_by_day || []} />
            <BarChart title="Notes created" unit="Notes" data={stats.notes_by_day || []} />
            <BackupCard />
            <Paper variant="outlined" sx={{ borderRadius: '16px', p: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                Recent activity
              </Typography>
              <List dense disablePadding>
                {(stats.recent_activity || []).map((a, i) => (
                  <ListItem key={i} disableGutters>
                    <ListItemAvatar>
                      <Avatar sx={{ width: 32, height: 32, fontSize: 14, bgcolor: 'grey.500' }}>{(a.username || '?')[0].toUpperCase()}</Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={`@${a.username} ${ACTIVITY[a.type] || a.type}${a.detail ? ` · ${a.detail}` : ''}`}
                      secondary={new Date(a.at).toLocaleString()}
                    />
                  </ListItem>
                ))}
                {!(stats.recent_activity || []).length && (
                  <Typography variant="body2" color="text.secondary">
                    No activity yet.
                  </Typography>
                )}
              </List>
            </Paper>
          </>
        ) : (
          !error && <Skeleton variant="rounded" height={220} sx={{ borderRadius: '16px' }} />
        )}
      </Box>
    </>
  );
}
