// A short amber wash over one range of the text, used when a note opens at a task's line.
export const flashSx = {
  borderRadius: '4px',
  animation: 'line-flash 2.6s ease forwards',
  '@keyframes line-flash': { '0%, 55%': { backgroundColor: 'rgba(255,179,0,.38)' }, '100%': { backgroundColor: 'rgba(255,179,0,0)' } },
};
