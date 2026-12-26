import { memo, useEffect, useRef } from 'react';
import { Box, CircularProgress, Collapse, IconButton, LinearProgress, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { TransitionGroup } from 'react-transition-group';
import CloseRounded from '@mui/icons-material/CloseRounded';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import MicNoneOutlined from '@mui/icons-material/MicNoneOutlined';
import { formatSize } from '../components/attachments';
import { num, t, tn } from '../i18n';
import { DUR, reducedMotion } from '../motion';
import { cancelUpload, useUploads } from './queue';

function timeLeft(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 10) return t('a few seconds left');
  if (seconds < 60) return t('about {n} s left', { n: Math.ceil(seconds / 5) * 5 });
  return t('about {n} min left', { n: num(Math.round(seconds / 60)) });
}

const speed = (bps) => (bps >= 1024 * 1024 ? `${(bps / 1024 / 1024).toFixed(1)} MB/s` : `${Math.max(1, Math.round(bps / 1024))} KB/s`);

function status(job) {
  switch (job.state) {
    case 'waiting':
      return t('Waiting…');
    case 'preparing':
      return t('Making the photo smaller…');
    case 'processing':
      return t('Finishing…');
    default: {
      if (!job.sent) return t('Sending {size}…', { size: formatSize(job.total) });
      const parts = [t('{sent} of {total}', { sent: formatSize(job.sent), total: formatSize(job.total) })];
      // Rates settle after a second or two; before that they jump around.
      if (job.rate > 0 && performance.now() - job.startedAt > 1500) {
        parts.push(speed(job.rate));
        const left = timeLeft((job.total - job.sent) / job.rate);
        if (left) parts.push(left);
      }
      return parts.join(' · ');
    }
  }
}

// A small preview of a picture being uploaded, made from the file on this device.
function LocalThumb({ file }) {
  const ref = useRef(null);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    ref.current.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <Box
      component="img"
      ref={ref}
      alt=""
      decoding="async"
      sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: '8px', objectFit: 'cover', bgcolor: (theme) => alpha(theme.palette.text.primary, 0.08), display: 'block' }}
    />
  );
}

function Lead({ job }) {
  if (/^image\//.test(job.type)) return <LocalThumb file={job.file} />;
  return (
    <Box sx={{ width: 40, height: 40, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'accent.main', borderRadius: '8px', bgcolor: (theme) => alpha(theme.palette.text.primary, 0.06) }}>
      {/^audio\//.test(job.type) ? <MicNoneOutlined /> : <InsertDriveFileOutlined />}
    </Box>
  );
}

const Row = memo(function Row({ job, state, sent }) {
  const pct = job.total ? Math.min(100, (sent / job.total) * 100) : 0;
  const busy = state === 'preparing' || state === 'processing';
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1 }}>
      <Lead job={job} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: 15, fontWeight: 500, lineHeight: 1.35 }}>
          {job.name}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="div" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {status(job)}
          {job.originalSize && state !== 'preparing' ? ` · ${t('was {size}', { size: formatSize(job.originalSize) })}` : ''}
        </Typography>
        <LinearProgress
          // A new bar when the kind changes: otherwise the moving indeterminate bar slides back to the
          // determinate value and looks like progress that isn't there.
          key={busy ? 'busy' : 'bar'}
          variant={busy ? 'indeterminate' : 'determinate'}
          value={pct}
          aria-hidden
          sx={{
            mt: 0.75,
            height: 4,
            borderRadius: 2,
            bgcolor: (theme) => alpha(theme.palette.text.primary, 0.08),
            opacity: state === 'waiting' ? 0.5 : 1,
            '& .MuiLinearProgress-bar': { bgcolor: 'accent.main', borderRadius: 2 },
          }}
        />
      </Box>
      <Tooltip title={t('Cancel')}>
        <IconButton size="small" aria-label={t('Cancel upload of {name}', { name: job.name })} onClick={() => cancelUpload(job.id)} sx={{ alignSelf: 'center' }}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
  );
});

// Files on their way into this note, with progress, speed and time left. Lives in its own component so
// progress updates re-render only this card, never the editor.
export default function UploadProgress({ noteId }) {
  const jobs = useUploads(noteId);
  const timeout = reducedMotion() ? 0 : { enter: DUR.medium2, exit: DUR.short4 };
  const label = tn(jobs.length, 'Uploading {n} file', 'Uploading {n} files');
  return (
    <TransitionGroup component={null}>
      {jobs.length > 0 && (
        <Collapse key="card" timeout={timeout}>
          <Box
            role="group"
            aria-label={label}
            sx={{ mt: 2, maxWidth: 420, border: 1, borderColor: 'divider', borderRadius: '12px', px: 1.5, py: 0.25, bgcolor: 'background.paper' }}
          >
            <TransitionGroup component={null}>
              {jobs.map((j) => (
                <Collapse key={j.id} timeout={timeout}>
                  <Row job={j} state={j.state} sent={j.sent} rate={j.rate} />
                </Collapse>
              ))}
            </TransitionGroup>
          </Box>
        </Collapse>
      )}
    </TransitionGroup>
  );
}

// The Insert button's icon while files upload: overall progress for this note.
export function UploadRing({ noteId, children }) {
  const jobs = useUploads(noteId);
  if (!jobs.length) return children;
  const total = jobs.reduce((s, j) => s + (j.total || 0), 0);
  const sent = jobs.reduce((s, j) => s + (j.sent || 0), 0);
  const busy = jobs.every((j) => j.state !== 'uploading');
  return <CircularProgress size={20} color="inherit" variant={busy ? 'indeterminate' : 'determinate'} value={total ? Math.max(4, (sent / total) * 100) : 0} />;
}
