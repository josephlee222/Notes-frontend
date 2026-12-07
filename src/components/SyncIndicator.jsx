import { CircularProgress, IconButton, Tooltip } from '@mui/material';
import CloudDoneOutlined from '@mui/icons-material/CloudDoneOutlined';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import CloudSyncOutlined from '@mui/icons-material/CloudSyncOutlined';
import { useOnline, useSyncState } from '../hooks';
import { sync } from '../sync';

export default function SyncIndicator() {
  const online = useOnline();
  const s = useSyncState();
  let icon = <CloudSyncOutlined />;
  let label = 'Sync now';
  if (!online || s.status === 'offline') {
    icon = <CloudOffOutlined />;
    label = 'Offline. Changes are saved on this device and will sync later.';
  } else if (s.status === 'syncing') {
    icon = <CircularProgress size={20} color="inherit" />;
    label = 'Syncing';
  } else if (s.status === 'error') {
    icon = <SyncProblemOutlined />;
    label = `Sync failed: ${s.error}`;
  } else if (s.status === 'synced') {
    icon = <CloudDoneOutlined />;
    label = 'All changes synced';
  }
  return (
    <Tooltip title={label}>
      <IconButton color="inherit" onClick={() => sync()} aria-label={label}>
        {icon}
      </IconButton>
    </Tooltip>
  );
}
