import { LinearProgress } from '@mui/material';

/** How far an export or import is: { done, total }, or null while that isn't known. */
export default function JobBar({ progress, sx, ...bar }) {
  const total = progress?.total;
  return (
    <LinearProgress
      // (A new bar once it is: the moving one would slide back to the start.)
      key={total ? 'known' : 'moving'}
      component="span"
      variant={total ? 'determinate' : 'indeterminate'}
      value={total ? (progress.done / total) * 100 : undefined}
      sx={{ display: 'block', height: 6, borderRadius: '3px', ...sx }}
      {...bar}
    />
  );
}
