import { useEffect, useState } from 'react';
import { Box, ButtonBase, CircularProgress, IconButton, Tooltip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import CloudUploadOutlined from '@mui/icons-material/CloudUploadOutlined';
import { useOnline, useSyncState } from '../hooks';
import { onNotesChanged, sync } from '../sync';
import { getDirtyNotes } from '../db';

function usePendingCount() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => getDirtyNotes().then((d) => alive && setN(d.filter((x) => x.title || x.content || x.encrypted || x.purge).length));
    load();
    const off = onNotesChanged(load);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return n;
}

// One line describing sync, for the drawer header.
export function useSyncSummary() {
  const online = useOnline();
  const s = useSyncState();
  const pending = usePendingCount();
  if (!online || s.status === 'offline') return { kind: 'offline', text: pending ? `Offline · ${pending} change${pending > 1 ? 's' : ''} waiting` : 'Offline' };
  if (s.status === 'error') return { kind: 'error', text: `Sync failed: ${s.error}` };
  if (pending) return { kind: 'pending', text: `${pending} change${pending > 1 ? 's' : ''} waiting to sync` };
  if (s.status === 'syncing') return { kind: 'syncing', text: 'Syncing…' };
  if (s.lastSync) return { kind: 'synced', text: `Synced ${new Date(s.lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` };
  return { kind: 'idle', text: '' };
}

// Only report waiting changes once they've waited a few seconds, so normal typing doesn't flash the icon.
function useSettled(n, ms = 4000) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!n) {
      setV(0);
      return;
    }
    const t = setTimeout(() => setV(n), ms);
    return () => clearTimeout(t);
  }, [n, ms]);
  return v;
}

// Takes an app bar slot only when there is something to say: offline, waiting changes, or an error.
export default function SyncIndicator() {
  const online = useOnline();
  const s = useSyncState();
  const pending = useSettled(usePendingCount());
  let icon = null;
  let label = '';
  if (!online || s.status === 'offline') {
    icon = <CloudOffOutlined />;
    label = 'Offline. Changes are saved on this device and will sync later.';
  } else if (s.status === 'error') {
    icon = <SyncProblemOutlined />;
    label = `Sync failed: ${s.error}. Tap to retry.`;
  } else if (pending > 0) {
    icon = s.status === 'syncing' ? <CircularProgress size={20} color="inherit" /> : <CloudUploadOutlined />;
    label = `${pending} change${pending > 1 ? 's' : ''} waiting to sync. Tap to sync now.`;
  }
  if (!icon) return null;
  // Offline says so in words, as the editor does, not with an icon alone.
  if (!online || s.status === 'offline')
    return (
      <Tooltip title={label}>
        <ButtonBase
          onClick={() => sync()}
          aria-label={label}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mx: 0.5, px: 1, height: 32, borderRadius: '16px', color: 'text.secondary', typography: 'caption', fontWeight: 500, bgcolor: (t) => alpha(t.palette.text.primary, 0.06), flexShrink: 0 }}
        >
          <CloudOffOutlined sx={{ fontSize: 18 }} />
          <Box component="span">Offline</Box>
        </ButtonBase>
      </Tooltip>
    );
  return (
    <Tooltip title={label}>
      <IconButton color="inherit" onClick={() => sync()} aria-label={label}>
        {icon}
      </IconButton>
    </Tooltip>
  );
}
