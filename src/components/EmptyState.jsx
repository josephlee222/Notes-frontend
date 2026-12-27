import { Stack, Typography } from '@mui/material';

/**
 * A page or list with nothing in it: a picture, what is (not) there, and a line about how to change that.
 * `children`: buttons under it. `good`: nothing is wrong or missing (the picture in the app's colour, not grey).
 */
export default function EmptyState({ icon: Icon, title, text, good, children, sx, ...rest }) {
  return (
    <Stack spacing={1} {...rest} sx={{ alignItems: 'center', textAlign: 'center', mt: 12, px: 2, color: 'text.secondary', ...sx }}>
      {Icon && <Icon sx={{ fontSize: 72, color: good ? 'primary.main' : 'text.disabled' }} />}
      <Typography variant="h6" component="p" color="textPrimary">
        {title}
      </Typography>
      {text && (
        <Typography variant="body2" sx={{ maxWidth: 360 }}>
          {text}
        </Typography>
      )}
      {children}
    </Stack>
  );
}
