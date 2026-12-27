import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Table, TableBody, TableCell, TableRow } from '@mui/material';
import { SHORTCUTS } from '../shortcuts';
import { t } from '../i18n';

export default function ShortcutsDialog({ open, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('Keyboard shortcuts')}</DialogTitle>
      {/* (Focusable, so that the arrow keys can scroll it on small screens.) */}
      <DialogContent tabIndex={0}>
        <Table size="small" sx={{ tableLayout: { xs: 'fixed', sm: 'auto' }, overflowWrap: 'anywhere', '& td:first-of-type': { pl: 0 }, '& td:last-of-type': { pr: 0 } }}>
          <TableBody>
            {SHORTCUTS.map(([keys, does]) => (
              <TableRow key={does}>
                <TableCell sx={{ whiteSpace: { sm: 'nowrap' } }}>
                  <Box component="kbd" sx={{ display: 'inline-block', fontFamily: 'ui-monospace, monospace', px: 0.75, py: 0.25, borderRadius: '4px', bgcolor: 'action.hover', border: 1, borderColor: 'divider' }}>
                    {keys.reduce((key, other) => t('{key} or {other}', { key, other }))}
                  </Box>
                </TableCell>
                <TableCell sx={{ pl: { xs: 0, sm: 2 } }}>{t(does)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Close')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
