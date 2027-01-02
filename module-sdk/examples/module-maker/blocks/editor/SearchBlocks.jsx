// The field over the categories that finds a block by a word. On a phone it is a button beside them, and takes their place while it is used.
import { useEffect, useRef, useState } from 'react';
import { Box, ButtonBase, IconButton, InputBase } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { t } from 'notes-kit/react';
import { SEARCH } from './drawers.js';

const WAIT = 120; // ms after a letter

export function SearchBlocks({ narrow, side, drawer, board }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef(null);
  const timer = useRef(0);
  // (Another category was opened, or on a phone something was taken: then the word is done with.)
  const [before, setBefore] = useState(drawer);
  if (before !== drawer) {
    setBefore(drawer);
    if (drawer ? drawer !== SEARCH : narrow && text.trim()) {
      setText('');
      setOpen(false);
    }
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  const look = (word, wait = WAIT) => {
    setText(word);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => (word.trim() ? board.current?.open(SEARCH, word) : drawer === SEARCH && board.current?.open(null)), wait);
  };
  const close = () => {
    look('', 0);
    if (narrow) setOpen(false);
    else input.current?.focus();
  };
  const field = (
    <InputBase
      inputRef={input}
      value={text}
      autoFocus={narrow}
      onChange={(e) => look(e.target.value)}
      onFocus={() => text.trim() && drawer !== SEARCH && look(text, 0)}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        close();
      }}
      placeholder={t('Search')}
      startAdornment={<SearchRounded sx={{ fontSize: 20, color: 'text.secondary', mr: 0.75, flex: 'none' }} />}
      endAdornment={(text || narrow) && <IconButton size="small" aria-label={t('Close search')} onClick={close} sx={{ mr: '-6px', p: '4px' }}><CloseRounded sx={{ fontSize: 18 }} /></IconButton>}
      slotProps={{ input: { 'aria-label': t('Search blocks'), autoComplete: 'off', enterKeyHint: 'search', 'data-own-undo': '' } }}
      sx={{ width: '100%', height: 40, pl: 1, pr: 1, borderRadius: '12px', fontSize: narrow ? '1rem' : '0.875rem', bgcolor: 'action.hover', '&.Mui-focused': { boxShadow: 'inset 0 0 0 2px var(--b-accent)' } }}
    />
  );
  if (!narrow) return <Box sx={{ position: 'absolute', zIndex: 21, top: 0, left: 0, width: `calc(${side} - 1px)`, p: '12px 8px 8px', bgcolor: 'var(--b-side)' }}>{field}</Box>;
  return open ? (
    <Box sx={{ position: 'absolute', zIndex: 21, left: 0, right: 0, bottom: 0, height: 59, p: '9px 12px', bgcolor: 'var(--b-side)', borderTop: 1, borderColor: 'divider' }}>{field}</Box>
  ) : (
    <Box sx={{ position: 'absolute', zIndex: 21, left: 0, bottom: 0, width: 56, height: 59, p: '9px 4px 9px 12px', bgcolor: 'var(--b-side)', borderTop: 1, borderColor: 'divider' }}>
      <ButtonBase aria-label={t('Search blocks')} onClick={() => setOpen(true)} sx={{ width: 40, height: 40, borderRadius: '20px', bgcolor: 'action.hover' }}>
        <SearchRounded sx={{ fontSize: 22 }} />
      </ButtonBase>
    </Box>
  );
}
