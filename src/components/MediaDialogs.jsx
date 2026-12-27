import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { COLOR_NAMES } from '../labels';
import { t } from '../i18n';

export function ColorDialog({ open, value, onClose, onSave, colors, mode }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('Colour')}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, py: 1 }}>
          {[null, ...Object.keys(colors)].map((k) => (
            <Box key={k || 'none'} sx={{ textAlign: 'center' }}>
              <Box
                role="button"
                className="own-colour"
                aria-pressed={(value || null) === k}
                aria-label={k ? t(COLOR_NAMES[k]) : t('No colour')}
                onClick={() => onSave(k)}
                sx={{
                  width: 48,
                  height: 48,
                  mx: 'auto',
                  borderRadius: '50%',
                  cursor: 'pointer',
                  bgcolor: k ? colors[k][mode === 'dark' ? 'dark' : 'light'] : 'background.paper',
                  border: '2px solid',
                  borderColor: (value || null) === k ? 'primary.main' : 'divider',
                }}
              />
              <Typography variant="caption">{k ? t(COLOR_NAMES[k]) : t('None', { ctx: 'colour' })}</Typography>
            </Box>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Close')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
