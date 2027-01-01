// What stands over the table: which texts show, the search, and what one press does for all of them.
import { useEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, InputAdornment, OutlinedInput } from '@mui/material';
import AutoFixHighOutlined from '@mui/icons-material/AutoFixHighOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import WidthFullOutlined from '@mui/icons-material/WidthFullOutlined';
import { num, t, tn } from 'notes-kit/react';
import { fingerRoom, ToggleChip, ToolButton } from '../ui/controls.jsx';

/** A search that is only an icon until it is wanted. onChange(null, left) closes it; left: because one went on somewhere else. */
export function SearchField({ value, onChange, sx }) {
  const close = () => onChange(null);
  return (
    <OutlinedInput
      size="small"
      autoFocus
      value={value}
      placeholder={t('Search')}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), close())}
      onBlur={() => !value && onChange(null, true)}
      startAdornment={<InputAdornment position="start"><SearchRounded sx={{ fontSize: 20 }} /></InputAdornment>}
      endAdornment={<IconButton size="small" edge="end" aria-label={t('Close search')} onMouseDown={(e) => e.preventDefault()} onClick={close} sx={{ minWidth: 32, minHeight: 32, p: 0.5, ...fingerRoom }}><CloseRounded sx={{ fontSize: 18 }} /></IconButton>}
      slotProps={{ input: { type: 'search', 'aria-label': t('Search'), enterKeyHint: 'search' } }}
      sx={[{ borderRadius: '12px', height: 40, bgcolor: 'background.paper', '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' } }, sx].flat()}
    />
  );
}

/** How many of them there are, beside the word for them. */
const Count = ({ children }) => <Box component="span" sx={{ opacity: 0.75, fontVariantNumeric: 'tabular-nums' }}>{children}</Box>;

export function Filters({ filter, onFilter, query, onQuery, all, missing, wrong, long, onLong, known, onFill }) {
  const [searching, setSearching] = useState(false);
  const searched = useRef(null);
  const open = searching || !!query;
  const close = (left) => {
    setSearching(false);
    onQuery('');
    if (!left) requestAnimationFrame(() => searched.current?.querySelector('button')?.focus());
  };
  // (The browser only finds what is drawn, and of a long list that isn't all.)
  const find = all > 80;
  useEffect(() => {
    if (!find) return undefined;
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'f' || e.target.closest?.('[role=dialog]')) return;
      e.preventDefault();
      setSearching(true);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [find]);
  const chip = (value, label, count) => <ToggleChip on={filter === value} onClick={() => onFilter(value)}>{label} <Count>{num(count)}</Count></ToggleChip>;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, minHeight: 40 }}>
      {chip('all', t('All'), all)}
      {chip('missing', t('Missing'), missing)}
      {(wrong > 0 || filter === 'check') && chip('check', t('To check'), wrong)}
      <ToggleChip on={long} icon={WidthFullOutlined} onClick={onLong}>{t('Long words test')}</ToggleChip>
      <Box ref={searched} sx={{ display: 'flex', flex: '1 1 40px', justifyContent: 'flex-end', minWidth: open ? 140 : 40 }}>
        {open ? <SearchField value={query} onChange={(value, left) => (value == null ? close(left) : onQuery(value))} sx={{ flex: '0 1 240px', minWidth: 0 }} /> : <ToolButton label={t('Search')} icon={SearchRounded} onClick={() => setSearching(true)} />}
      </Box>
      {known > 0 && (
        <Button onClick={onFill} startIcon={<AutoFixHighOutlined />} sx={{ minHeight: 40, px: 2, bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', whiteSpace: 'nowrap', '&:hover': { bgcolor: 'primaryContainer.main', filter: 'brightness(0.96)' } }}>
          {tn(known, 'Fill {n} common word', 'Fill {n} common words')}
        </Button>
      )}
    </Box>
  );
}
