// Where a module shows, over its preview: only when there is something to choose. (On a phone the line goes on at the side.)
import { Box } from '@mui/material';
import { t } from 'notes-kit/react';
import { Segments } from '../ui/controls.jsx';

/** of: what usePreview() gives. */
export function PlaceSegments({ of: { places, place, pick } }) {
  if (places.length < 2) return null;
  return (
    <Box sx={{ flex: 'none', maxWidth: 1, overflowX: 'auto', scrollbarWidth: 'none' }}>
      <Segments small label={t('Where it shows')} value={place} onChange={pick} options={places.map((p) => ({ value: p.id, label: t(p.name) }))} sx={{ maxWidth: 'none' }} />
    </Box>
  );
}
