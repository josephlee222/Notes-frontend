import { alpha } from '@mui/material/styles';

const wash = (strength) => ({ backgroundColor: (t) => alpha(t.palette.accent.main, strength) });

// A short wash in the accent colour over one range of the text, used when a note opens at a task's line.
export const flashSx = {
  borderRadius: '4px',
  animation: 'line-flash 2.6s ease forwards',
  '@keyframes line-flash': { '0%, 55%': wash(0.38), '100%': wash(0) },
};
