// How far a language is: its name, how much there is, and a bar.
import { Box, LinearProgress, Typography } from '@mui/material';
import { percent, t } from 'notes-kit/react';
import { written } from './languages.js';

/** title: what stands before the bar at the left. */
export function Progress({ title, language, done, total, sx }) {
  const all = done >= total;
  // (99.6% isn't all of it yet.)
  const share = total ? Math.min(done / total, all ? 1 : 0.99) : 1;
  const green = (theme) => (theme.palette.mode === 'dark' ? '#81c995' : '#1b7340');
  return (
    <Box sx={[{ minWidth: 0 }, sx].flat()}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 0.75 }}>
        <Typography variant="body2" lang={language} style={written(language)} noWrap sx={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{title}</Typography>
        <Typography variant="caption" sx={{ fontWeight: 600, color: all ? green : 'text.secondary' }}>{all ? t('Done') : percent(share)}</Typography>
      </Box>
      <LinearProgress variant="determinate" value={share * 100} aria-label={title} sx={{ height: 6, borderRadius: '3px', '& .MuiLinearProgress-bar': { bgcolor: all ? green : 'accent.main' } }} />
    </Box>
  );
}
