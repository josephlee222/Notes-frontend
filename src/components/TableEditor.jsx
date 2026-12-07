import { useEffect, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputBase, Stack, Tooltip, useMediaQuery } from '@mui/material';
import Add from '@mui/icons-material/Add';
import Remove from '@mui/icons-material/Remove';

const splitRow = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'));
const isSep = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);

/** Find the Markdown table around the caret. Returns { start, end, rows } or null. */
export function findTableAt(md, caret) {
  const lines = md.split('\n');
  let pos = 0;
  let idx = 0;
  for (; idx < lines.length; idx++) {
    if (caret <= pos + lines[idx].length) break;
    pos += lines[idx].length + 1;
  }
  const isRow = (l) => l != null && l.includes('|');
  if (!isRow(lines[idx])) return null;
  let a = idx;
  let b = idx;
  while (a > 0 && isRow(lines[a - 1])) a--;
  while (b < lines.length - 1 && isRow(lines[b + 1])) b++;
  const block = lines.slice(a, b + 1);
  if (block.length < 2 || !isSep(block[1])) return null;
  const start = lines.slice(0, a).join('\n').length + (a ? 1 : 0);
  const end = start + block.join('\n').length;
  const rows = [block[0], ...block.slice(2)].map(splitRow);
  const cols = Math.max(...rows.map((r) => r.length));
  return { start, end, rows: rows.map((r) => [...r, ...Array(cols - r.length).fill('')]) };
}

export function toMarkdown(rows) {
  const cols = rows[0].length;
  const esc = (c) => (c || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const widths = Array.from({ length: cols }, (_, j) => Math.max(3, ...rows.map((r) => esc(r[j]).length)));
  const line = (r) => `| ${r.map((c, j) => esc(c).padEnd(widths[j])).join(' | ')} |`;
  return [line(rows[0]), `| ${widths.map((w) => '-'.repeat(w)).join(' | ')} |`, ...rows.slice(1).map(line)].join('\n');
}

export default function TableEditor({ open, initial, onClose, onSave }) {
  const full = useMediaQuery('(max-width:600px)');
  const [rows, setRows] = useState([]);
  useEffect(() => {
    if (open)
      setRows(
        initial?.length
          ? initial.map((r) => [...r])
          : [
              ['Column 1', 'Column 2', 'Column 3'],
              ['', '', ''],
              ['', '', ''],
            ],
      );
  }, [open, initial]);
  const cols = rows[0]?.length || 0;
  const set = (i, j, v) => setRows((rs) => rs.map((r, a) => (a === i ? r.map((c, b) => (b === j ? v : c)) : r)));
  const addRow = () => setRows((rs) => [...rs, Array(cols).fill('')]);
  const delRow = () => setRows((rs) => (rs.length > 2 ? rs.slice(0, -1) : rs));
  const addCol = () => setRows((rs) => rs.map((r, i) => [...r, i ? '' : `Column ${cols + 1}`]));
  const delCol = () => setRows((rs) => (cols > 1 ? rs.map((r) => r.slice(0, -1)) : rs));

  return (
    <Dialog open={open} onClose={onClose} fullScreen={full} fullWidth maxWidth="md">
      <DialogTitle>{initial ? 'Edit table' : 'Insert table'}</DialogTitle>
      <DialogContent dividers>
        <Stack direction="row" sx={{ mb: 1.5, flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
          {[
            ['Rows', rows.length - 1, addRow, delRow, rows.length <= 2],
            ['Columns', cols, addCol, delCol, cols <= 1],
          ].map(([label, n, add, del, minDisabled]) => (
            <Stack key={label} direction="row" sx={{ alignItems: 'center', border: 1, borderColor: 'divider', borderRadius: '24px', pl: 1.5 }}>
              <Box component="span" sx={{ typography: 'body2', mr: 0.25, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                {label}: {n}
              </Box>
              <Tooltip title={`Remove ${label.toLowerCase().slice(0, -1)}`}>
                <span>
                  <IconButton size="small" onClick={del} disabled={minDisabled} aria-label={`Remove ${label.toLowerCase().slice(0, -1)}`}>
                    <Remove fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title={`Add ${label.toLowerCase().slice(0, -1)}`}>
                <IconButton size="small" onClick={add} aria-label={`Add ${label.toLowerCase().slice(0, -1)}`}>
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
                        placeholder={i === 0 ? 'Header' : ''}
                        sx={{ px: 1, py: 0.5, width: '100%', fontWeight: i === 0 ? 600 : 400 }}
                        inputProps={{ 'aria-label': `Row ${i + 1} column ${j + 1}` }}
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
          Cancel
        </Button>
        <Button variant="contained" onClick={() => onSave(toMarkdown(rows))}>
          {initial ? 'Update table' : 'Insert'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
