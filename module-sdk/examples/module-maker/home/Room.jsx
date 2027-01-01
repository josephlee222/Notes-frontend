// How much room the modules take of what a module maker may keep.
import { Box, LinearProgress, Typography } from '@mui/material';
import { num, t, useLoad } from 'notes-kit/react';
import { room } from '../state/store.js';

const KB = 1024;
const size = (bytes) => (bytes < KB * KB ? t('{n} KB', { n: num(Math.ceil(bytes / KB)) }) : t('{n} MB', { n: num(Math.round((bytes / KB / KB) * 10) / 10) }));

/** of: something that is different once anything was saved or deleted. */
export function Room({ of }) {
  const { data } = useLoad(room, [of]);
  if (!data?.limit) return null;
  const share = data.used / data.limit;
  const text = t('{used} of {limit} used', { used: size(data.used), limit: size(data.limit) });
  const near = share > 0.8;
  return (
    <Box component="footer" sx={{ mt: 4, maxWidth: 360 }}>
      <Typography variant="caption" color="textSecondary" component="p">{text}</Typography>
      <LinearProgress variant="determinate" aria-label={text} value={Math.min(100, Math.max(1.5, share * 100))} sx={{ mt: 0.75, height: 4, borderRadius: '2px', bgcolor: 'action.selected', '& .MuiLinearProgress-bar': { borderRadius: '2px', bgcolor: near ? 'accent.main' : 'text.secondary' } }} />
      <Typography variant="caption" color="textSecondary" component="p" sx={{ mt: 1 }}>
        {near ? t('There is not much room left. Pack what you want to keep as a file, and delete what you no longer need here.') : t('The zip of a packed module holds its project, so you can open it here again.')}
      </Typography>
    </Box>
  );
}
