import { useEffect, useMemo } from 'react';
import { Box } from '@mui/material';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { useAuth } from '../../AuthContext';
import NotePanel from '../../components/NotePanel';
import { useLatest } from '../../useLatest';
import { CustomIcon, noteMenuItems } from './info';
import { ModuleView } from './ModuleView';
import { useNoteHost } from './useNoteHost';

/**
 * A custom module's side panel (its "panel" slot) for the open note.
 *   item     the panel's key in noteMenuItems()
 *   note, flush, refresh   from useNoteDoc()
 */
export default function ModulePanel({ open, onClose, inline = false, item: key, note, flush, refresh }) {
  const { user } = useAuth();
  const item = noteMenuItems(user).find((i) => i.key === key);
  const host = useNoteHost({ note, flush, refresh });
  const close = useLatest(onClose);
  const ui = useMemo(
    () => ({
      close: () => close.current(),
      leave: () => !inline && close.current(), // a sheet over the note goes with it; a panel beside it stays
    }),
    [close, inline],
  );
  // Turned off or removed while open.
  const gone = open && !item;
  useEffect(() => {
    if (gone) close.current();
  }, [gone, close]);
  if (!item) return null;
  return (
    <NotePanel open={open} onClose={onClose} inline={inline} label={item.label} icon={<CustomIcon info={item.info} fallback={ExtensionOutlined} sx={{ fontSize: '1.375rem' }} />} data-testid="module-panel">
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative', mb: 'env(safe-area-inset-bottom)' }}>
        <ModuleView key={key} module={item} ui={ui} onCancel={onClose} {...host} />
      </Box>
    </NotePanel>
  );
}
