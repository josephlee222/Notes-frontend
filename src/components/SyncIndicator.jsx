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

/** 'offline', 'unreachable', 'error' or null: what keeps notes from syncing. (Trying again doesn't change the last two.) */
function useTrouble() {
  const online = useOnline();
  const { status } = useSyncState();
  const [last, setLast] = useState(status);
  if (status !== 'syncing' && status !== last) setLast(status);
  if (!online || status === 'offline') return 'offline';
  return last === 'unreachable' || last === 'error' ? last : null;
}

/** For pages where a few waiting changes are no news: only what is wrong. */
export const TroubleSign = () => (useTrouble() ? <SyncIndicator /> : null);

// Takes an app bar slot only when there is something to say: offline, waiting changes, or an error.
// `short`: an icon without its word where the bar is narrow.
export default function SyncIndicator({ short }) {
  const trouble = useTrouble();
  const syncing = useSyncState().status === 'syncing';
  const pending = useSettled(usePendingCount());
  const files = useSettled(useFileCount());
  const seeFiles = files > 0 && tn(files, '{n} file waiting to upload. Tap to view.', '{n} files waiting to upload. Tap to view.');
  const onTap = () => {
    sync();
    if (files) showFiles();
  };
  let icon = null;
  let label = '';
  let word = '';
  if (trouble === 'offline') {
    icon = <CloudOffOutlined sx={{ fontSize: 18 }} />;
    word = t('Offline');
    label = t('Offline. Changes are saved on this device and will sync later.');
  } else if (trouble === 'unreachable') {
    icon = syncing ? <CircularProgress size={18} color="inherit" /> : <CloudOffOutlined sx={{ fontSize: 18 }} />;
    word = t("Can't connect");
    label = t("Can't connect to the server. Changes are saved on this device. Tap to try again.");
  } else if (trouble) {
    icon = <SyncProblemOutlined />;
    label = t("Couldn't sync: server error. Tap to try again.");
  } else if (pending > 0) {
    icon = syncing ? <CircularProgress size={20} color="inherit" /> : <CloudUploadOutlined />;
    label = tn(pending, '{n} change waiting to sync. Tap to sync now.', '{n} changes waiting to sync. Tap to sync now.');
  } else if (files) icon = <CloudUploadOutlined />;
  if (!icon) return null;
  label = sentences(label, seeFiles);
  // Connection problems say so in words, as the editor does, not with an icon alone. (With large text the word only grows a
  // little: the bar has no more room for it on a phone.)
  if (word)
    return (
      <Tooltip title={label}>
        <ButtonBase
          onClick={onTap}
          aria-label={label}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mx: 0.5, px: 1, minWidth: 32, justifyContent: 'center', height: 32, borderRadius: '16px', color: 'text.secondary', typography: 'caption', fontSize: 'min(0.75rem, 14px)', fontWeight: 500, bgcolor: (theme) => alpha(theme.palette.text.primary, 0.06), flexShrink: 0, whiteSpace: 'nowrap', '&::after': { content: '""', position: 'absolute', inset: '-4px' } }} // (40 px to touch)
        >
          {icon}
          {/* On phones "Can't connect" is icon-only so the search field keeps its room; the page explains it. On the
              narrowest ones no word fits. */}
          <Box component="span" sx={short || trouble === 'unreachable' ? { display: { xs: 'none', sm: 'inline' }, '#list-pane &': { display: 'none' } } : { '@media (max-width:359.95px)': { display: 'none' } }}>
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
