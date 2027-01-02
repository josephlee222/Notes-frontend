import { useRef, useState } from 'react';
import { Box, ListItemButton, ListItemText } from '@mui/material';
import { setAppearance, useAppearance } from '../../appearance';
import FontName from './FontName';
import FontPicker from './FontPicker';
import { steady } from './steady';

/** A row with a font, which opens the list of them. of: what it is the font of, 'font' or 'noteFont' in appearance.js. */
export default function FontRow({ title, of, ids, say }) {
  const [open, setOpen] = useState(false);
  const chosen = useAppearance()[of];
  const value = ids.includes(chosen) ? chosen : ids[0]; // (another version of the app may have more)
  const row = useRef(null);
  return (
    <>
      <ListItemButton ref={row} aria-haspopup="dialog" onClick={() => setOpen(true)} sx={{ minHeight: 64, py: 1, px: 'var(--side)', gap: 2, borderRadius: 0 }}>
        <ListItemText primary={title} secondary={<FontName id={value} />} sx={{ my: 0 }} />
        <Box component="span" aria-hidden sx={{ color: 'text.secondary', fontSize: '1.5rem', lineHeight: 1 }}>
          <FontName id={value} sample />
        </Box>
      </ListItemButton>
      <FontPicker open={open} title={title} of={of} ids={ids} value={value} onPick={(id) => steady(row.current, () => setAppearance({ [of]: id }))} onClose={() => setOpen(false)} say={say} />
    </>
  );
}
