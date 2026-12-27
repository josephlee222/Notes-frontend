import { Box, Typography } from '@mui/material';
import { t, txn } from '../i18n';

// How wide a text is about, in the size of its letters: Chinese and Japanese ones are twice as wide as Latin ones.
const width = (text) => [...text].reduce((sum, c) => sum + (c > '\u2e80' ? 1 : /\d/.test(c) ? 0.58 : 0.46), 0);

/** The count in a selection bar: "3 selected", or only "3" where the buttons beside it leave no room for all of it. */
export default function SelectedCount({ n }) {
  const all = width(t('{n} <w>selected</w>', { n }).replace(/<\/?w>/g, ''));
  return (
    <Typography variant="h6" component="p" noWrap sx={{ flex: 1, minWidth: 0, ml: { xs: 0.5, sm: 1 }, containerType: 'inline-size' }}>
      {txn(n, '{n} <w>selected</w>', '{n} <w>selected</w>', {
        w: (c) => (
          <Box component="span" sx={{ [`@container (max-width: ${all.toFixed(2)}em)`]: { display: 'none' } }}>
            {c}
          </Box>
        ),
      })}
    </Typography>
  );
}
