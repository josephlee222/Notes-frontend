import { useId } from 'react';
import { Box, Typography } from '@mui/material';
import PageSlider from './PageSlider';

// (The track goes on beyond the slider by half a thumb, so the thumb stays on it at both ends.)
const sliderSx = {
  display: 'block',
  width: 'calc(100% - 24px)',
  mx: '12px',
  height: 16,
  py: '16px !important', // 48 px to touch, with a mouse too
  color: 'inherit',
  '& .MuiSlider-rail': { left: -12, width: 'calc(100% + 24px)', borderRadius: '8px', opacity: 1, background: 'linear-gradient(to right, var(--track))' },
  '& .MuiSlider-thumb': {
    width: 24,
    height: 24,
    bgcolor: 'var(--at)',
    border: '3px solid #fff',
    boxShadow: '0 1px 4px rgba(0,0,0,.45)',
    transition: 'none', // it is where the finger is
    '&::before': { display: 'none' },
    '&:hover, &.Mui-active': { boxShadow: '0 1px 4px rgba(0,0,0,.45)' },
    '&.Mui-focusVisible': { boxShadow: '0 1px 4px rgba(0,0,0,.45)', outline: '2px solid var(--focus)', outlineOffset: '2px' },
  },
  '@media (forced-colors: active)': { '& .MuiSlider-rail, & .MuiSlider-thumb': { forcedColorAdjust: 'none', outline: '1px solid CanvasText' }, '& .MuiSlider-thumb.Mui-focusVisible': { outline: '3px solid Highlight' } },
};

/** A slider on a track of colours. onChange(value, done): done at the end, when the finger lets go. text: the value in words. */
export default function ColorSlider({ label, value, max, text, track, color, onChange }) {
  const id = useId();
  return (
    <Box sx={{ mt: 1 }}>
      <Typography id={id} variant="body2" color="textSecondary">
        {label}
      </Typography>
      <PageSlider
        aria-labelledby={id}
        aria-valuetext={text}
        value={value}
        max={max}
        track={false}
        onChange={(_, v) => onChange(v, false)}
        onChangeCommitted={(e, v) => onChange(v, e.type.startsWith('pointer'))} // (a key that is held down is no end yet)
        sx={sliderSx}
        style={{ '--track': track, '--at': color }}
      />
    </Box>
  );
}
