import { useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputBase, Stack, Tooltip, useMediaQuery } from '@mui/material';
import Add from '@mui/icons-material/Add';
import Remove from '@mui/icons-material/Remove';
import GrowTextarea from './GrowTextarea';
import { GROW_SX } from './growSx';
import { toMarkdown } from './markdownTables';
import { useResetOn } from '../useReset';
import { num, t } from '../i18n';

/** The table window. `table`: { rows, align } to change one (see markdownTables.js), or null for a new one. */
export default function TableEditor({ open, table, onClose, onSave, onDelete }) {
  const full = useMediaQuery('(max-width:600px)');
  const [rows, setRows] = useState([]);
  const [align, setAlign] = useState([]);
  const [editing, setEditing] = useState(false); // kept, so the words don't change while the window closes
  useResetOn([open, table], () => {
    if (!open) return;
    setEditing(!!table);
    setAlign(table?.align || []);
    setRows(
      table
        ? table.rows.map((r) => [...r])
        : [
            [1, 2, 3].map((n) => t('Column {n}', { n })),
            ['', '', ''],
            ['', '', ''],
          ],
    );
  });
  const cols = rows[0]?.length || 0;
  const set = (i, j, v) => setRows((rs) => rs.map((r, a) => (a === i ? r.map((c, b) => (b === j ? v : c)) : r)));
  const addRow = () => setRows((rs) => [...rs, Array(cols).fill('')]);
  const delRow = () => setRows((rs) => (rs.length > 2 ? rs.slice(0, -1) : rs));
  const addCol = () => setRows((rs) => rs.map((r, i) => [...r, i ? '' : t('Column {n}', { n: cols + 1 })]));
  const delCol = () => {
    if (cols < 2) return;
    setRows((rs) => rs.map((r) => r.slice(0, -1)));
    setAlign((a) => a.slice(0, cols - 1));
  };

  return (
    <Dialog open={open} onClose={onClose} fullScreen={full} fullWidth maxWidth="md">
      <DialogTitle>{editing ? t('Edit table') : t('Insert table')}</DialogTitle>
      <DialogContent dividers>
        <Stack direction="row" sx={{ mb: 1.5, flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
          {[
            [t('Rows: {n}', { n: num(rows.length - 1) }), t('Add row'), addRow, t('Remove row'), delRow, rows.length <= 2],
            [t('Columns: {n}', { n: num(cols) }), t('Add column'), addCol, t('Remove column'), delCol, cols <= 1],
          ].map(([label, addLabel, add, delLabel, del, minDisabled], i) => (
            <Stack key={i} direction="row" sx={{ alignItems: 'center', border: 1, borderColor: 'divider', borderRadius: '24px', pl: 1.5 }}>
              <Box component="span" sx={{ typography: 'body2', mr: 0.25, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                {label}
              </Box>
              <Tooltip title={delLabel}>
                <span>
                  <IconButton size="small" onClick={del} disabled={minDisabled} aria-label={delLabel}>
                    <Remove fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title={addLabel}>
                <IconButton size="small" onClick={add} aria-label={addLabel}>
                  <Add fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          ))}
        </Stack>
        <Box sx={{ overflowX: 'auto' }}>
          <Box component="table" sx={{ borderCollapse: 'collapse', minWidth: '100%' }}>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <Box
                      component="td"
                      key={j}
                      sx={{ border: 1, borderColor: 'divider', p: 0, minWidth: 110, verticalAlign: 'top', bgcolor: i === 0 ? 'action.hover' : undefined }}
                    >
                      <InputBase
                        // Enter starts another line in the cell.
                        inputComponent={GrowTextarea}
                        value={c}
                        onChange={(e) => set(i, j, e.target.value)}
                        placeholder={i === 0 ? t('Header') : ''}
                        sx={{ px: 1, py: 0.5, width: '100%', fontWeight: i === 0 ? 600 : 400, textAlign: align[j] || undefined, '& textarea': { ...GROW_SX, textAlign: 'inherit' } }}
                        inputProps={{ 'aria-label': t('Row {row} column {column}', { row: i + 1, column: j + 1 }) }}
                      />
                    </Box>
                  ))}
                </tr>
              ))}
            </tbody>
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        {editing && onDelete && (
          <Button color="error" onClick={onDelete} sx={{ mr: 'auto' }}>
            {t('Delete table')}
          </Button>
        )}
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={() => onSave(toMarkdown(rows, align))}>
          {editing ? t('Update table') : t('Insert')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
