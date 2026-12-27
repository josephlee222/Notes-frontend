import { memo, useEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, LinearProgress, ListItemIcon, Menu, MenuItem, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import CloseRounded from '@mui/icons-material/CloseRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import MicNoneOutlined from '@mui/icons-material/MicNoneOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import { formatSize } from '../components/attachments';
import { useShell } from '../components/shell';
import { num, t } from '../i18n';
import { fileOfUpload, isActive, removeUpload, retryUpload, STUCK } from './queue';
import { atEnd } from '../components/edges';

function timeLeft(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 10) return t('a few seconds left');
  if (seconds < 60) return t('about {n} s left', { n: Math.ceil(seconds / 5) * 5 });
  return t('about {n} min left', { n: num(Math.round(seconds / 60)) });
}

const speed = (bps) => (bps >= 1024 * 1024 ? `${(bps / 1024 / 1024).toFixed(1)} MB/s` : `${Math.max(1, Math.round(bps / 1024))} KB/s`);

function status(job, online) {
  switch (job.state) {
    case 'refused':
      return job.refused;
    case 'stuck':
      return t(STUCK[job.stuck]);
    case 'waiting':
    case 'held':
      if (!online) return t("Uploads when you're back online");
      if (job.state === 'waiting') return t('Waiting…');
      return job.status ? t('The server had a problem. Trying again soon.') : t("Couldn't reach the server. Trying again soon.");
    case 'preparing':
      return t('Making the photo smaller…');
    case 'processing':
    case 'sent':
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

const ACTION = { width: 40, height: 40 };
const LEAD = { width: 40, height: 40, flexShrink: 0, borderRadius: '8px' };

// A small preview of a picture on its way, made from the file on this device.
function LocalThumb({ job, onError }) {
  const ref = useRef(null);
  const { id, file } = job;
  useEffect(() => {
    let url = null;
    let gone = false;
    const show = (f) => {
      if (!gone) ref.current.src = url = URL.createObjectURL(f);
    };
    if (file) show(file);
    else fileOfUpload(id).then(show, onError);
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, file, onError]);
  return <Box component="img" ref={ref} alt="" decoding="async" onError={onError} sx={{ ...LEAD, objectFit: 'cover', bgcolor: (theme) => alpha(theme.palette.text.primary, 0.08), display: 'block' }} />;
}

function Lead({ job }) {
  const [noThumb, setNoThumb] = useState(false); // a picture this browser can't show
  const [onError] = useState(() => () => setNoThumb(true));
  if (/^image\//.test(job.type) && !noThumb) return <LocalThumb job={job} onError={onError} />;
  return (
    <Box sx={{ ...LEAD, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'accent.main', bgcolor: (theme) => alpha(theme.palette.text.primary, 0.06) }}>
      {/^audio\//.test(job.type) ? <MicNoneOutlined /> : <InsertDriveFileOutlined />}
    </Box>
  );
}

function saveToDevice(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

/**
 * One file on its way into a note: how far it is, or what keeps it and what can be done about it. `state`, `sent` and
 * `tries` are the job's own (it is changed in place, so they are what says that there is something new to draw).
 * `children`: a line under the name. `onStorage`: opens the list of files in the account, when that is full.
 */
export default memo(function UploadRow({ job, state, sent, online, onStorage, children }) {
  const { toast } = useShell();
  const [menuEl, setMenuEl] = useState(null);
  const { id, name } = job;
  const asks = state === 'refused' || state === 'stuck'; // it doesn't go on without the person
  const waits = state === 'held' || (state === 'waiting' && !online);
  const pct = job.total ? Math.min(100, (sent / job.total) * 100) : 0;
  const busy = state !== 'uploading' && isActive(job);

  const remove = () => {
    const undo = removeUpload(id);
    toast(t('Removed {name}', { name }), { label: t('Undo'), onClick: undo });
  };
  const save = () => fileOfUpload(id).then(saveToDevice, (e) => toast(e.message));
  const retry = () => retryUpload(id);
  const then = (fn) => () => {
    setMenuEl(null);
    fn();
  };

  return (
    <Box sx={{ py: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Lead job={job} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 15, fontWeight: 500, lineHeight: 1.35 }}>
            {name}
          </Typography>
          {children}
          <Typography variant="caption" component="div" role={asks ? 'status' : undefined} color={asks ? 'error' : 'textSecondary'} sx={{ lineHeight: 1.4, fontVariantNumeric: 'tabular-nums' }}>
            {status(job, online)}
            {job.originalSize && state !== 'preparing' && !waits && !asks ? ` · ${t('was {size}', { size: formatSize(job.originalSize) })}` : ''}
            {job.kept === false && ` · ${t('Keep the app open: this device has no room to store it.')}`}
          </Typography>
          {!waits && !asks && (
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
          )}
        </Box>
        {waits ? (
          <Box sx={{ display: 'flex', mr: -1 }}>
            {online && (
              <Tooltip title={t('Retry')}>
                <IconButton aria-label={t('Send {name} again', { name })} onClick={retry} sx={ACTION}>
                  <RefreshRounded fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <IconButton aria-label={t('{name}, file options', { name })} aria-haspopup="menu" onClick={(e) => setMenuEl(e.currentTarget)} sx={ACTION}>
              <MoreVert fontSize="small" />
            </IconButton>
          </Box>
        ) : (
          !asks && (
            <Tooltip title={t('Cancel')}>
              <IconButton aria-label={t('Cancel upload of {name}', { name })} onClick={remove} sx={{ ...ACTION, mr: -1 }}>
                <CloseRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          )
        )}
      </Box>
      {asks && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1, pl: '44px', mt: 0.5, '& .MuiButton-root': { minHeight: 40, minWidth: 0, px: 1 } }}>
          {/* (When its note takes it again, it goes in by itself.) */}
          {state === 'refused' && (
            <Button size="small" onClick={retry}>
              {t('Retry')}
            </Button>
          )}
          {state === 'refused' && job.refused === t('Your storage is full') && (
            <Button size="small" onClick={onStorage}>
              {t('Free up space')}
            </Button>
          )}
          <Button size="small" onClick={save}>
            {t('Save to device')}
          </Button>
          <Button size="small" color="inherit" onClick={remove}>
            {t('Remove')}
          </Button>
        </Box>
      )}
      <Menu {...atEnd} anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
        <MenuItem onClick={then(save)}>
          <ListItemIcon>
            <FileDownloadOutlined />
          </ListItemIcon>
          {t('Save to device')}
        </MenuItem>
        <MenuItem onClick={then(remove)}>
          <ListItemIcon>
            <DeleteOutlineRounded />
          </ListItemIcon>
          {t('Remove')}
        </MenuItem>
      </Menu>
    </Box>
  );
});
