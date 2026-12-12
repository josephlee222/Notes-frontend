import { getPref } from '../prefs';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Table, TableBody, TableCell, TableRow } from '@mui/material';

const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
export const SHORTCUTS = [
  ['N  or  Alt+N', 'New note'],
  [`/  or  ${mod}+K`, 'Search notes'],
  ['?', 'Show keyboard shortcuts'],
  ['Esc', 'Close the note or clear selection'],
  [`${mod}+S`, 'Save and sync now'],
  [`${mod}+E`, 'Switch between edit and preview'],
  [`${mod}+B  /  ${mod}+I`, 'Bold / italic'],
  [`${mod}+Shift+K`, 'Link to another note'],
  ['[[', 'Start a link to another note'],
];

export default function ShortcutsDialog({ open, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Keyboard shortcuts</DialogTitle>
      <DialogContent>
        <Table size="small">
          <TableBody>
            {SHORTCUTS.map(([k, d]) => [k, k === `${mod}+E` && getPref('editor') === 'rich' ? 'Switch between rich text and Markdown source' : d]).map(([k, d]) => (
              <TableRow key={k}>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  <Box component="kbd" sx={{ fontFamily: 'ui-monospace, monospace', px: 0.75, py: 0.25, borderRadius: '4px', bgcolor: 'action.hover', border: 1, borderColor: 'divider' }}>
                    {k}
                  </Box>
                </TableCell>
                <TableCell>{d}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
