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

// One line describing sync, for the drawer header. Server errors are put in plain words; the raw
// message stays in `detail` for a Details link.
export function useSyncSummary() {
  const online = useOnline();
  const s = useSyncState();
  const pending = usePendingCount();
  const waiting = pending ? ` · ${pending} change${pending > 1 ? 's' : ''} waiting` : '';
  if (!online || s.status === 'offline') return { kind: 'offline', text: `Offline${waiting}` };
  if (s.status === 'unreachable') return { kind: 'unreachable', text: `Can't connect to the server${waiting}`, detail: s.error };
  if (s.status === 'error') return { kind: 'error', text: `Couldn't sync. Something went wrong on the server.`, detail: s.error };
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
  let word = '';
  if (!online || s.status === 'offline') {
    icon = <CloudOffOutlined sx={{ fontSize: 18 }} />;
    word = 'Offline';
    label = 'Offline. Changes are saved on this device and will sync later.';
  } else if (s.status === 'unreachable') {
    icon = <CloudOffOutlined sx={{ fontSize: 18 }} />;
    word = "Can't connect";
    label = "Can't connect to the server. Changes are saved on this device. Tap to try again.";
  } else if (s.status === 'error') {
    icon = <SyncProblemOutlined />;
    label = 'Couldn\'t sync. Something went wrong on the server. Tap to try again.';
  } else if (pending > 0) {
    icon = s.status === 'syncing' ? <CircularProgress size={20} color="inherit" /> : <CloudUploadOutlined />;
    label = `${pending} change${pending > 1 ? 's' : ''} waiting to sync. Tap to sync now.`;
  }
  if (!icon) return null;
  // Connection problems say so in words, as the editor does, not with an icon alone.
  if (word)
    return (
      <Tooltip title={label}>
        <ButtonBase
          onClick={() => sync()}
          aria-label={label}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mx: 0.5, px: 1, minWidth: 32, justifyContent: 'center', height: 32, borderRadius: '16px', color: 'text.secondary', typography: 'caption', fontWeight: 500, bgcolor: (t) => alpha(t.palette.text.primary, 0.06), flexShrink: 0, whiteSpace: 'nowrap' }}
        >
          {icon}
          {/* On phones "Can't connect" is icon-only so the search field keeps its room; the page explains it. */}
          <Box component="span" sx={s.status === 'unreachable' && online ? { display: { xs: 'none', sm: 'inline' }, '#list-pane &': { display: 'none' } } : undefined}>
            {word}
          </Box>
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
