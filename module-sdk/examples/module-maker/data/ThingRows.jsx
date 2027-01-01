// The things that a list starts with, in a small table; on a phone as a card each.
import { Box, Button, Checkbox, IconButton, OutlinedInput, Tooltip, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { isEnter, t, tn } from 'notes-kit/react';
import { Labelled, useWide } from '../ui/controls.jsx';
import { NumberCell } from './StartField.jsx';
import { emptyOf } from './values.js';

const WIDTH = { text: 'minmax(140px, 2fr)', number: 'minmax(84px, 0.8fr)', yesno: 'minmax(64px, 0.5fr)', date: '156px' };
const MOST = 100; // (of these a start value has enough; more would be data for somewhere else)
let made = 0;
export const newRow = (cells = {}, id) => ({ key: `r${++made}`, id, cells });

/** fields: [{ key, name, kind }]; rows: [{ key, id?, cells: { [field.key]: value } }]; now: they are those of the running module, and not those at first. */
export function ThingRows({ fields, rows, onChange, now = false }) {
  const wide = useWide();
  const set = (row, field, value) => onChange(rows.map((r) => (r === row ? { ...r, cells: { ...r.cells, [field.key]: value } } : r)));
  const focusRow = (host, at) => requestAnimationFrame(() => host?.querySelectorAll('[data-row]')[at]?.querySelector('input')?.focus());
  const add = (e) => {
    const host = e.currentTarget.closest('[data-rows]');
    onChange([...rows, newRow()]);
    focusRow(host, rows.length);
  };
  const remove = (e, row) => {
    const host = e.currentTarget.closest('[data-rows]');
    const at = rows.indexOf(row);
    onChange(rows.filter((r) => r !== row));
    focusRow(host, Math.min(at, rows.length - 2));
  };
  const cell = (row, field, i) => {
    const value = row.cells[field.key] ?? emptyOf(field.kind);
    const label = `${field.name || t('Field')} ${i + 1}`;
    const plain = wide ? { borderRadius: 0, fontSize: '0.875rem', '& .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' } } : { borderRadius: '10px', fontSize: '0.875rem', '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' } };
    if (field.kind === 'yesno') return <Checkbox checked={value === true} onChange={(e) => set(row, field, e.target.checked)} slotProps={{ input: { 'aria-label': label } }} sx={{ justifySelf: 'start', ml: wide ? 0.5 : -1 }} />;
    if (field.kind === 'number') return <NumberCell key={field.kind} label={label} value={value} minus={!wide} onChange={(v) => set(row, field, v)} sx={plain} />;
    if (field.kind !== 'text' && field.kind !== 'date') return <Typography variant="body2" color="textSecondary" sx={{ px: 1.5 }}>…</Typography>;
    return (
      <OutlinedInput
        fullWidth
        size="small"
        type={field.kind === 'date' ? 'date' : 'text'}
        value={String(value ?? '')}
        onChange={(e) => set(row, field, e.target.value)}
        slotProps={{ input: { 'aria-label': label, autoComplete: 'off' } }}
        sx={plain}
      />
    );
  };
  const bin = (row, i) => (
    <Tooltip title={t('Remove')}>
      <IconButton size="small" aria-label={t('Remove thing {n}', { n: i + 1 })} onClick={(e) => remove(e, row)} sx={{ color: 'text.secondary' }}>
        <DeleteOutlineRounded fontSize="small" />
      </IconButton>
    </Tooltip>
  );
  // Enter goes on with the next thing, and makes one at the end.
  const onKeyDown = (e) => {
    if (!isEnter(e) || e.ctrlKey || e.metaKey || e.target.type === 'checkbox' || !e.target.matches('input')) return;
    e.preventDefault();
    e.stopPropagation();
    const all = [...e.currentTarget.querySelectorAll('[data-row]')];
    const at = all.indexOf(e.target.closest('[data-row]'));
    if (at < all.length - 1) focusRow(e.currentTarget, at + 1);
    else if (rows.length < MOST) add(e);
  };
  const columns = `${fields.map((f) => WIDTH[f.kind] || WIDTH.text).join(' ')} 44px`;
  const shown = fields.filter((f) => f.name);
  return (
    <Labelled label={now ? t('Now') : t('At first')} end={rows.length > 1 && <Typography variant="caption" color="textSecondary">{tn(rows.length, '{n} thing', '{n} things')}</Typography>}>
      <Box data-rows onKeyDown={onKeyDown}>
        {wide && !!rows.length && (
          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '12px', bgcolor: 'background.paper', overflowX: 'auto', maxHeight: 320, overflowY: 'auto' }}>
            <Box aria-hidden sx={{ display: 'grid', gridTemplateColumns: columns, position: 'sticky', top: 0, zIndex: 1, bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
              {fields.map((f) => (
                <Typography key={f.key} variant="caption" color="textSecondary" noWrap sx={{ px: 1.75, py: 1, fontFamily: 'var(--mono)' }}>
                  {f.name || '…'}
                </Typography>
              ))}
            </Box>
            {rows.map((row, i) => (
              <Box key={row.key} data-row sx={{ display: 'grid', gridTemplateColumns: columns, alignItems: 'center', minHeight: 44, '& + &': { borderTop: 1, borderColor: 'divider' } }}>
                {fields.map((f) => (
                  <Box key={`${f.key} ${f.kind}`} sx={{ minWidth: 0, display: 'grid' }}>{cell(row, f, i)}</Box>
                ))}
                {bin(row, i)}
              </Box>
            ))}
          </Box>
        )}
        {!wide && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {rows.map((row, i) => (
              <Box key={row.key} data-row sx={{ display: 'flex', gap: 0.5, pl: 1.5, py: 1, border: 1, borderColor: 'divider', borderRadius: '12px', bgcolor: 'background.paper' }}>
                <Box sx={{ flex: 1, minWidth: 0, display: 'grid', gridTemplateColumns: 'minmax(64px, auto) 1fr', alignItems: 'center', columnGap: 1.5, rowGap: 1 }}>
                  {shown.map((f) => (
                    <Box key={`${f.key} ${f.kind}`} sx={{ display: 'contents' }}>
                      <Typography aria-hidden variant="caption" color="textSecondary" sx={{ fontFamily: 'var(--mono)', overflowWrap: 'anywhere' }}>{f.name}</Typography>
                      {cell(row, f, i)}
                    </Box>
                  ))}
                </Box>
                {bin(row, i)}
              </Box>
            ))}
          </Box>
        )}
        {!rows.length && (
          <Typography variant="body2" color="textSecondary" sx={{ border: '1px dashed', borderColor: 'divider', borderRadius: '12px', px: 2, py: 1.5 }}>
            {now ? t('The list is empty.') : t('The list is empty at first. What is added to it later is kept.')}
          </Typography>
        )}
        <Button size="small" startIcon={<AddRounded />} onClick={add} disabled={!shown.length || rows.length >= MOST} sx={{ mt: 1, ml: -2 }}>
          {t('Add a thing')}
        </Button>
      </Box>
    </Labelled>
  );
}
