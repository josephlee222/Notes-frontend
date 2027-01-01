// A field with its name over it, for windows that ask for a few words.
import { useId } from 'react';
import { Box, OutlinedInput, Typography } from '@mui/material';

/** onChange(text). What else it is given goes to the field. */
export default function LabelledField({ label, value, onChange, maxLength, sx, ...field }) {
  const id = useId();
  return (
    <Box sx={sx}>
      <Typography variant="body2" component="label" htmlFor={id} sx={{ display: 'block', mb: 1, fontWeight: 600, color: 'text.secondary' }}>
        {label}
      </Typography>
      <OutlinedInput id={id} value={value} onChange={(e) => onChange(e.target.value)} fullWidth inputProps={{ maxLength }} sx={{ borderRadius: '12px' }} {...field} />
    </Box>
  );
}
