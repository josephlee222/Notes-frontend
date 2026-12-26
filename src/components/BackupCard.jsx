import { useState } from 'react';
import { Alert, AlertTitle, Box, Button, Collapse, LinearProgress, Paper, Skeleton, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutlined';
import { dateTime, formatBytes } from '../format';
import { msg, serverText, t } from '../i18n';
import { TIMING } from '../motion';

const BACKUP_STATUS = { queued: msg('queued'), running: msg('running'), success: msg('success'), failed: msg('failed') };

/** At the top of the Admin page while the last good backup is too old. Takes what useBackups() returns. */
export function BackupWarning({ backups, busy, run }) {
  // What it says stays as it was while it folds away after a good backup.
  const [late, setLate] = useState(null);
  if (backups?.overdue && late !== backups) setLate(backups);
  if (!late) return null;
  return (
    // The space below is its own (mb takes the page's away), so nothing jumps when it is gone.
    <Collapse in={!!backups?.overdue} appear timeout={TIMING.fold} unmountOnExit sx={{ mb: -2 }}>
      <Alert severity="warning" sx={{ borderRadius: '16px', mb: 2 }} data-testid="backup-warning">
        <AlertTitle>{late.last_success_at ? t('The last good backup is from {date}', { date: dateTime(late.last_success_at) }) : t('There is no good backup yet')}</AlertTitle>
        {late.last_success_at
          ? t('If something happens to the server, everything changed since then is lost.')
          : t('If something happens to the server, everything on it is lost.')}
        {late.last?.status === 'failed' && late.last.error && (
          <Box sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>{t('The last try failed: {error}', { error: serverText(late.last.error) })}</Box>
        )}
        <Button size="small" color="inherit" variant="outlined" onClick={run} disabled={busy} sx={{ mt: 1.5, display: 'block' }}>
          {t(busy ? 'Backing up…' : 'Back up now')}
        </Button>
      </Alert>
    </Collapse>
  );
}

/** Backups on the Admin page: how the last one went, one now, and the ones before. Takes what useBackups() returns. */
export default function BackupCard({ backups: b, error, busy, run }) {
  const last = b?.last;
  const ok = last?.status === 'success';
  // Kept while the progress folds away.
  const [phase, setPhase] = useState('queued');
  const now = b?.pending?.status || (busy ? 'queued' : phase);
  if (now !== phase) setPhase(now);
  return (
    <Paper variant="outlined" sx={{ borderRadius: '16px', p: 2 }} data-testid="backups">
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
          {t('Backups')}
        </Typography>
        <Button size="small" variant="contained" onClick={run} disabled={busy || !b}>
          {t(busy ? 'Backing up…' : 'Back up now')}
        </Button>
      </Box>
      {error && <Alert severity="warning">{error}</Alert>}
      {!b && !error && <Skeleton variant="text" sx={{ width: '60%' }} />}
      {b && (
        <>
          <Collapse in={busy} timeout={TIMING.fold} unmountOnExit>
            <Box role="status" sx={{ pb: 1.5 }}>
              <Typography variant="body2">
                {phase === 'running' ? t('Backing up. You can leave this page.') : t('Waiting to start. This can take a minute.')}
              </Typography>
              <LinearProgress aria-hidden sx={{ mt: 0.75, borderRadius: '2px' }} />
            </Box>
          </Collapse>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            {ok ? <CheckCircleOutline sx={{ color: 'success.main' }} fontSize="small" /> : <ErrorOutline sx={{ color: last ? 'error.main' : 'text.disabled' }} fontSize="small" />}
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {!last ? t('No backup yet') : ok ? t('Last backup succeeded') : t('Last backup failed')}
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {last?.at ? `${dateTime(last.at)}${last.size ? ` · ${formatBytes(last.size)}` : ''}` : ''}
            {last?.error ? ` · ${serverText(last.error)}` : ''}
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
                  {b.history.slice(0, 7).map((h) => (
                    <TableRow key={h.id}>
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
