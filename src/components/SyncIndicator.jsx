import { useEffect, useState } from 'react';
import { Box, ButtonBase, CircularProgress, IconButton, Tooltip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import CloudUploadOutlined from '@mui/icons-material/CloudUploadOutlined';
import { useOnline, useSyncState } from '../hooks';
import { sync } from '../sync';
import { usePendingCount } from './syncSummary';
import { sentences, t, tn } from '../i18n';
import { showFiles, useFileCount } from '../uploads/store';

// Only report waiting changes once they've waited a few seconds, so normal typing doesn't flash the icon.
function useSettled(n, ms = 4000) {
  const [v, setV] = useState(0);
  if (!n && v) setV(0); // nothing waiting any more: clear at once
  useEffect(() => {
    if (!n) return;
    const timer = setTimeout(() => setV(n), ms);
    return () => clearTimeout(timer);
  }, [n, ms]);
  return n ? v : 0;
}

// Takes an app bar slot only when there is something to say: offline, waiting changes, or an error.
// `short`: an icon without its word where the bar is narrow.
export default function SyncIndicator({ short }) {
  const online = useOnline();
  const s = useSyncState();
  const pending = useSettled(usePendingCount());
  const files = useSettled(useFileCount());
  const seeFiles = files > 0 && tn(files, '{n} file waiting to upload. Tap to see it.', '{n} files waiting to upload. Tap to see them.');
  const onTap = () => {
    sync();
    if (files) showFiles();
  };
  let icon = null;
  let label = '';
  let word = '';
  if (!online || s.status === 'offline') {
    icon = <CloudOffOutlined sx={{ fontSize: 18 }} />;
    word = t('Offline');
    label = t('Offline. Changes are saved on this device and will sync later.');
  } else if (s.status === 'unreachable') {
    icon = <CloudOffOutlined sx={{ fontSize: 18 }} />;
    word = t("Can't connect");
    label = t("Can't connect to the server. Changes are saved on this device. Tap to try again.");
  } else if (s.status === 'error') {
    icon = <SyncProblemOutlined />;
    label = t("Couldn't sync. Something went wrong on the server. Tap to try again.");
  } else if (pending > 0) {
    icon = s.status === 'syncing' ? <CircularProgress size={20} color="inherit" /> : <CloudUploadOutlined />;
    label = tn(pending, '{n} change waiting to sync. Tap to sync now.', '{n} changes waiting to sync. Tap to sync now.');
  } else if (files) icon = <CloudUploadOutlined />;
  if (!icon) return null;
  label = sentences(label, seeFiles);
  // Connection problems say so in words, as the editor does, not with an icon alone.
  if (word)
    return (
      <Tooltip title={label}>
        <ButtonBase
          onClick={onTap}
          aria-label={label}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mx: 0.5, px: 1, minWidth: 32, justifyContent: 'center', height: 32, borderRadius: '16px', color: 'text.secondary', typography: 'caption', fontWeight: 500, bgcolor: (theme) => alpha(theme.palette.text.primary, 0.06), flexShrink: 0, whiteSpace: 'nowrap' }}
        >
          {icon}
          {/* On phones "Can't connect" is icon-only so the search field keeps its room; the page explains it. */}
          <Box component="span" sx={short || (s.status === 'unreachable' && online) ? { display: { xs: 'none', sm: 'inline' }, '#list-pane &': { display: 'none' } } : undefined}>
            {word}
          </Box>
        </ButtonBase>
      </Tooltip>
    );
  return (
    <Tooltip title={label}>
      <IconButton color="inherit" onClick={onTap} aria-label={label}>
        {icon}
      </IconButton>
    </Tooltip>
  );
}
