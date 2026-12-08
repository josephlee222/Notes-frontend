// Read-only, line-by-line note preview (headings, lists, checklist items), like the app's cards.
import { Box, Typography } from '@mui/material';
import CheckBox from '@mui/icons-material/CheckBox';
import CheckBoxOutlineBlank from '@mui/icons-material/CheckBoxOutlineBlank';
import { previewLines } from '../preview';

export default function PreviewLines({ md, max = 6 }) {
  const lines = previewLines(md, max);
  if (!lines.length) return null;
  return (
    <Box sx={{ color: 'text.secondary', typography: 'body2', overflowWrap: 'anywhere' }}>
      {lines.map((l, i) =>
        l.type === 'gap' ? (
          <Box key={i} sx={{ height: 6 }} />
        ) : l.type === 'task' ? (
          <Box key={i} sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75 }}>
            {l.checked ? <CheckBox sx={{ fontSize: 18, mt: '1px', color: 'primary.main' }} /> : <CheckBoxOutlineBlank sx={{ fontSize: 18, mt: '1px' }} />}
            <Box component="span" sx={{ flex: 1, minWidth: 0, ...(l.checked ? { textDecoration: 'line-through', opacity: 0.7 } : {}) }}>
              {l.text}
            </Box>
          </Box>
        ) : l.type === 'heading' ? (
          <Typography key={i} variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }} noWrap>
            {l.text}
          </Typography>
        ) : l.type === 'bullet' ? (
          <Box key={i} sx={{ display: 'flex', gap: 0.75, pl: l.indent ? 1.5 : 0 }}>
            <span>{l.marker}</span>
            <Box component="span" sx={{ flex: 1, minWidth: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              {l.text}
            </Box>
          </Box>
        ) : (
          <Box key={i} sx={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {l.text}
          </Box>
        ),
      )}
    </Box>
  );
}
