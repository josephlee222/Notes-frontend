import { LinearProgress } from '@mui/material';
import { storageText } from '../format';
import { toLch } from '../palette';

// A bar that always looks red (with a red accent) would warn of nothing: it is grey until there is a reason to.
const isRed = (colour) => {
  const [, strength, hue] = toLch(colour);
  return strength > 0.06 && hue > 10 && hue < 42;
};

/** How full the person's storage is, when it has a limit. Red when there is less than a tenth left. */
export default function StorageBar({ user, height = 6, sx }) {
  const { storage_used: used = 0, storage_quota: quota } = user;
  if (quota == null) return null;
  const share = used / Math.max(quota, 1);
  return (
    <LinearProgress
      component="span"
      variant="determinate"
      value={used ? Math.min(100, Math.max(2, share * 100)) : 0} // (a little shows as a dot)
      color={share > 0.9 ? 'error' : 'primary'}
      aria-label={storageText(user)}
      sx={{ display: 'block', height, borderRadius: `${height / 2}px`, ...(share <= 0.9 && { '& .MuiLinearProgress-bar': { bgcolor: (t) => (isRed(t.palette.primary.main) ? 'text.secondary' : undefined) } }), ...sx }}
    />
  );
}
