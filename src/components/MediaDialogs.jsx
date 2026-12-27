import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { COLOR_NAMES } from '../labels';
import { msg, t } from '../i18n';
import ColorDots from './ColorDots';

export function ColorDialog({ open, value, onClose, onSave, colors, mode }) {
  const dots = [{ id: null, name: msg('None', 'colour') }, ...Object.keys(colors).map((id) => ({ id, name: COLOR_NAMES[id], css: colors[id][mode] }))];
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('Colour')}</DialogTitle>
      <DialogContent sx={{ px: 2 }}>
        <ColorDots names label={t('Colour')} colors={dots} value={value || null} onPick={onSave} size={48} sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', pt: 0.5 }} />
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Close')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
