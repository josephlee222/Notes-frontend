import { useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputBase, Stack, Tooltip, useMediaQuery } from '@mui/material';
import Add from '@mui/icons-material/Add';
import Remove from '@mui/icons-material/Remove';
import { toMarkdown } from './markdownTables';
import { useResetOn } from '../useReset';
import { num, t } from '../i18n';

/** Find the Markdown table around the caret. Returns { start, end, rows } or null. */

export default function TableEditor({ open, initial, onClose, onSave }) {
  const full = useMediaQuery('(max-width:600px)');
  const [rows, setRows] = useState([]);
  useResetOn([open, initial], () => {
    if (open)
      setRows(
        initial?.length
          ? initial.map((r) => [...r])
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
  const delCol = () => setRows((rs) => (cols > 1 ? rs.map((r) => r.slice(0, -1)) : rs));

  return (
    <Dialog open={open} onClose={onClose} fullScreen={full} fullWidth maxWidth="md">
      <DialogTitle>{initial ? t('Edit table') : t('Insert table')}</DialogTitle>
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
                      sx={{ border: 1, borderColor: 'divider', p: 0, minWidth: 110, bgcolor: i === 0 ? 'action.hover' : undefined }}
                    >
                      <InputBase
                        value={c}
                        onChange={(e) => set(i, j, e.target.value)}
                        placeholder={i === 0 ? t('Header') : ''}
                        sx={{ px: 1, py: 0.5, width: '100%', fontWeight: i === 0 ? 600 : 400 }}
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
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={() => onSave(toMarkdown(rows))}>
          {initial ? t('Update table') : t('Insert')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
