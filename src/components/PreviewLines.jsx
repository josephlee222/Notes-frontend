// Read-only, line-by-line note preview (headings, lists, checklist items), like the app's cards.
import { Box, Typography } from '@mui/material';
import CheckBox from '@mui/icons-material/CheckBox';
import CheckBoxOutlineBlank from '@mui/icons-material/CheckBoxOutlineBlank';
import { struck } from '../markdown/listLook';
import { NOTE_FONT } from '../noteText';
import { previewLines } from '../preview';
import { DueChip } from './DueChip';

const upTo = (n) => ({ display: '-webkit-box', WebkitLineClamp: n, WebkitBoxOrient: 'vertical', overflow: 'hidden' });

/** max: how many lines of the note. short: only those that say something, each cut off at the end of its line. */
export default function PreviewLines({ md, max = 6, short = false }) {
  const lines = short ? previewLines(md, max * 2).filter((l) => l.type !== 'gap').slice(0, max) : previewLines(md, max);
  if (!lines.length) return null;
  const cut = (n) => (short ? { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } : n ? upTo(n) : {});
  return (
    <Box sx={{ color: 'text.secondary', typography: 'body2', fontFamily: NOTE_FONT, overflowWrap: 'anywhere' }}>
      {lines.map((l, i) =>
        l.type === 'gap' ? (
          <Box key={i} sx={{ height: 6 }} />
        ) : l.type === 'task' ? (
          <Box key={i} sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75 }}>
            {l.checked ? <CheckBox sx={{ fontSize: '1.125rem', mt: '1px', color: 'primary.main' }} /> : <CheckBoxOutlineBlank sx={{ fontSize: '1.125rem', mt: '1px' }} />}
            <Box component="span" sx={{ flex: 1, minWidth: 0, ...(short ? { display: 'flex' } : {}) }}>
              <Box component="span" sx={{ ...cut(0), ...(l.checked ? struck : {}) }}>
                {l.text}
              </Box>{' '}
              {l.due && <DueChip date={l.due} done={l.checked} />}
            </Box>
          </Box>
        ) : l.type === 'heading' ? (
          <Typography key={i} variant="body2" sx={{ fontFamily: NOTE_FONT, fontWeight: 600, color: 'text.primary' }} noWrap>
            {l.text}
          </Typography>
        ) : l.type === 'bullet' ? (
          <Box key={i} sx={{ display: 'flex', gap: 0.75, pl: l.indent ? 1.5 : 0 }}>
            <span>{l.marker}</span>
            <Box component="span" sx={{ flex: 1, minWidth: 0, ...cut(2) }}>
              {l.text}
            </Box>
          </Box>
        ) : (
          <Box key={i} sx={cut(3)}>
            {l.text}
          </Box>
        ),
      )}
    </Box>
  );
}
