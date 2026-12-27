import { Box, Button, DialogActions, DialogContent } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import FullScreenDialog from '../../components/FullScreenDialog';
import { usePhone } from '../../components/usePhone';
import { noteColor } from '../../notes';
import { t } from '../../i18n';
import TrashedNote from './TrashedNote';

/** A note in the trash opened to read, with what can be done with it. `left`: how long it stays, in words. */
export default function TrashedNoteDialog({ open, note, left, onClose, onRestore, onPurge }) {
  const phone = usePhone();
  const { mode } = useTheme().palette;
  const paper = noteColor(note?.color, mode) || 'background.paper';
  return (
    <FullScreenDialog
      bar
      bare
      open={open}
      onClose={onClose}
      title={t('Note in trash')}
      subtitle={left}
      maxWidth="md"
      paperSx={{ bgcolor: paper, ...(!phone && { maxWidth: 760 }), '& .MuiAppBar-root': { bgcolor: 'transparent' }, '& .scrolled': { boxShadow: (theme) => `0 1px 0 ${theme.palette.divider}` } }}
    >
      <DialogContent sx={{ px: { xs: 2.5, sm: 4 }, pt: '4px !important', pb: 3 }}>
        <Box sx={{ minHeight: { sm: 120 } }}>{note && <TrashedNote key={note.id} id={note.id} />}</Box>
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: phone ? 'calc(12px + env(safe-area-inset-bottom))' : 2, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
        <Button color="error" onClick={onPurge}>
          {t('Delete forever')}
        </Button>
        <Button variant="contained" onClick={onRestore}>
          {t('Restore')}
        </Button>
      </DialogActions>
    </FullScreenDialog>
  );
}
