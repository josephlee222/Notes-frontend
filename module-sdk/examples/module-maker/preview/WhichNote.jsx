// "Which note?": one of the person's own goes beside the module. The newest at first, and others by the words in them.
import { useEffect, useState } from 'react';
import { Box, ButtonBase, IconButton, InputAdornment, Typography } from '@mui/material';
import Check from '@mui/icons-material/Check';
import CloseRounded from '@mui/icons-material/CloseRounded';
import LockOutlined from '@mui/icons-material/LockOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { Load, t, titleOf, useLoad } from 'notes-kit/react';
import { Sheet, TextInput, useWide } from '../ui/controls.jsx';

const AFTER = 200; // ms after the last letter

/** server: see realNotes.js. Closes with the id of a note. */
export function WhichNote({ open, close, server }) {
  const wide = useWide();
  const [typed, setTyped] = useState('');
  const [words, setWords] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setWords(typed.trim().slice(0, 200)), AFTER);
    return () => clearTimeout(timer);
  }, [typed]);
  const found = useLoad(() => server.search(words), [words]);
  return (
    <Sheet open={open} onClose={() => close()} title={t('Which note?')} width={480} flush>
      <Box sx={{ display: 'flex', flexDirection: 'column', height: wide ? 'min(520px, calc(100vh - 140px))' : 'calc(88dvh - 92px)' }}>
        <Box sx={{ px: 3, pb: 1, flex: 'none' }}>
          <TextInput
            autoFocus={wide}
            placeholder={t('Search notes')}
            value={typed}
            onChange={setTyped}
            startAdornment={<InputAdornment position="start"><SearchRounded /></InputAdornment>}
            endAdornment={
              typed && (
                <InputAdornment position="end">
                  <IconButton size="small" edge="end" aria-label={t('Clear')} onClick={() => setTyped('')}><CloseRounded fontSize="small" /></IconButton>
                </InputAdornment>
              )
            }
            inputProps={{ enterKeyHint: 'search' }}
          />
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', px: 1.5, pb: 2 }}>
          <Load from={found} empty={<Typography role="status" color="textSecondary" sx={{ px: 1.5, pt: 2 }}>{words ? t('Nothing found for “{query}”', { query: words }) : t('You have no notes yet.')}</Typography>}>
            {({ data }) => data.map((note) => <Row key={note.id} note={note} now={note.id === server.beside?.id} onPick={() => close(note.id)} />)}
          </Load>
        </Box>
      </Box>
    </Sheet>
  );
}

const Row = ({ note, now, onPick }) => (
  <ButtonBase disabled={note.locked} aria-current={now || undefined} onClick={onPick} sx={{ width: 1, minHeight: 56, px: 1.5, py: 1, gap: 1.5, justifyContent: 'flex-start', textAlign: 'left', borderRadius: '12px', '&:hover': { bgcolor: 'action.hover' }, '&.Mui-disabled': { color: 'text.secondary' } }}>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>{titleOf(note)}</Typography>
      {note.excerpt && <Typography variant="caption" color="textSecondary" noWrap component="div">{note.excerpt}</Typography>}
    </Box>
    {note.locked && <LockOutlined sx={{ fontSize: 18, flex: 'none' }} />}
    {now && <Check sx={{ fontSize: 20, flex: 'none' }} />}
  </ButtonBase>
);
