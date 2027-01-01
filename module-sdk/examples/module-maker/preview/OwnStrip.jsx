// Over the module, while it is tried with the person's own notes: that it is those, and that nothing in them changes.
import { useEffect, useState } from 'react';
import { Box, Button } from '@mui/material';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { t } from 'notes-kit/react';

const STAYS = 4000; // ms that a change is spoken of
const LATE = 400; // ms after which it takes long enough to say so

/** of: what usePreview() gives. Nothing with other notes. */
export function OwnStrip({ of: { settings, pickNotes }, sx }) {
  const { notes, mine, wrote } = settings;
  const [seen, setSeen] = useState(wrote);
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSeen(wrote), STAYS);
    return () => clearTimeout(timer);
  }, [wrote]);
  useEffect(() => {
    const timer = setTimeout(() => setLate(mine === 'getting'), mine === 'getting' ? LATE : 0);
    return () => clearTimeout(timer);
  }, [mine]);
  if (notes !== 'mine') return null;
  const text =
    (mine === 'ended' && t('It may not read your notes any more.')) ||
    (mine === 'failed' && t("Your notes can't be read now.")) ||
    (mine === 'getting' && late && t('Getting your notes…')) ||
    (wrote !== seen && t('Only here, not in your notes.')) ||
    (mine === 'empty' && t('You have no notes yet.')) ||
    t('Your notes, read only');
  return (
    <Box sx={[{ flex: 'none', alignSelf: 'center', maxWidth: 1, minHeight: 36, display: 'flex', alignItems: 'center', gap: 1, pl: 1.5, pr: '4px', borderRadius: '18px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.3 }, sx].flat()}>
      <VisibilityOutlined sx={{ fontSize: 18, flex: 'none' }} />
      <Box component="span" role="status" sx={{ minWidth: 0 }}>{text}</Box>
      <Button size="small" color="inherit" onClick={() => pickNotes('many')} sx={{ flex: 'none', minWidth: 0, minHeight: 28, px: 1.25, py: 0, borderRadius: '14px', fontSize: 'inherit', bgcolor: 'action.hover', '&:hover': { bgcolor: 'action.selected' }, '&::after': { content: '""', position: 'absolute', inset: '-8px -4px' } }}>{t('Made-up notes')}</Button>
    </Box>
  );
}
