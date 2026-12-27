import { AppBar, Box, Button, Dialog, DialogActions, DialogContent, IconButton, Toolbar, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Close from '@mui/icons-material/Close';
import { noteColor } from '../../notes';
import { t } from '../../i18n';
import TrashedNote from './TrashedNote';

/** A note in the trash opened to read, with what can be done with it. `left`: how long it stays, in words. */
export default function TrashedNoteDialog({ open, note, left, onClose, onRestore, onPurge }) {
  const full = useMediaQuery('(max-width:599px)');
  const { mode } = useTheme().palette;
  const paper = noteColor(note?.color, mode) || 'background.paper';
  return (
    <Dialog open={open} onClose={onClose} fullScreen={full} fullWidth maxWidth="md" aria-label={t('Note in trash')} slotProps={{ paper: { sx: { bgcolor: paper, backgroundImage: 'none', ...(!full && { maxWidth: 760 }) } } }}>
      <AppBar position="static" color="transparent" component="div" sx={{ bgcolor: 'transparent', pt: full ? 'env(safe-area-inset-top)' : 0 }}>
        <Toolbar sx={{ gap: 1 }}>
          <IconButton edge="start" color="inherit" aria-label={t('Close')} onClick={onClose}>
            <Close />
          </IconButton>
          <Typography variant="body2" color="textSecondary" noWrap sx={{ flex: 1, minWidth: 0 }}>
            {t('Note in trash')} · {left}
          </Typography>
        </Toolbar>
      </AppBar>
      <DialogContent sx={{ px: { xs: 2.5, sm: 4 }, pt: '4px !important', pb: 3 }}>
        <Box sx={{ minHeight: { sm: 120 } }}>{note && <TrashedNote key={note.id} id={note.id} />}</Box>
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: full ? 'calc(12px + env(safe-area-inset-bottom))' : 2, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
        <Button color="error" onClick={onPurge}>
          {t('Delete forever')}
        </Button>
        <Button variant="contained" onClick={onRestore}>
          {t('Restore')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
