// The module that came, as it runs: with made-up notes, and nothing stays. At the side of the sheet, or in all of it on a phone.
import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { t } from 'notes-kit/react';
import { PlaceSegments } from '../preview/PlaceSegments.jsx';
import { makePreview } from '../preview/store.js';
import { Stage } from '../preview/Stage.jsx';
import { usePreview } from '../preview/usePreview.js';

export default function Look({ project }) {
  const [store] = useState(makePreview);
  const preview = usePreview({ of: { project, store }, alone: true });
  return (
    <Box sx={{ height: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, p: { xs: 1, sm: 2 } }}>
      <PlaceSegments of={preview} />
      <Stage of={preview} sx={{ flex: 1, width: 1, maxWidth: 420, minHeight: 0, borderRadius: '24px', boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.06), 0 6px 20px rgba(0, 0, 0, 0.14)' }} />
      <Typography variant="caption" color="textSecondary" sx={{ flex: 'none' }}>{t("Sample notes. Changes aren't saved.")}</Typography>
    </Box>
  );
}
