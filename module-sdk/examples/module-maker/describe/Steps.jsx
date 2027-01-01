// How it goes on with an AI app, step by step.
import { Box, Typography } from '@mui/material';
import { num } from 'notes-kit/react';

export const Steps = ({ steps, sx }) => (
  <Box component="ol" sx={[{ m: 0, p: 2, listStyle: 'none', display: 'grid', gap: 1.5, borderRadius: '16px', bgcolor: 'action.hover' }, sx].flat()}>
    {steps.map((step, i) => (
      <Typography key={i} component="li" variant="body2" sx={{ display: 'flex', gap: 1.5 }}>
        <Box component="span" aria-hidden sx={{ flex: 'none', width: 24, height: 24, mt: '-2px', lineHeight: '24px', borderRadius: '12px', textAlign: 'center', fontSize: '0.75rem', fontWeight: 700, bgcolor: 'action.hover' }}>{num(i + 1)}</Box>
        <span>{step}</span>
      </Typography>
    ))}
  </Box>
);
