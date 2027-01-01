// A field with its name over it and a hint under it, for windows that ask for a few words.
import { useId } from 'react';
import { Box, FormHelperText, OutlinedInput, Typography } from '@mui/material';

/** onChange(text). What else it is given goes to the field. */
export default function LabelledField({ label, hint, value, onChange, maxLength, sx, ...field }) {
  const id = useId();
  return (
    <Box sx={sx}>
      <Typography variant="body2" component="label" htmlFor={id} sx={{ display: 'block', mb: 1, fontWeight: 600, color: 'text.secondary' }}>
        {label}
      </Typography>
      <OutlinedInput id={id} value={value} onChange={(e) => onChange(e.target.value)} fullWidth inputProps={{ maxLength, 'aria-describedby': hint ? `${id}-hint` : undefined }} sx={{ borderRadius: '12px' }} {...field} />
      {hint && <FormHelperText id={`${id}-hint`}>{hint}</FormHelperText>}
    </Box>
  );
}
