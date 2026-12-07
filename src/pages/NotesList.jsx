import { useMemo, useState } from 'react';
import { Box, Card, CardActionArea, CardContent, Fab, IconButton, InputBase, Stack, Typography } from '@mui/material';
import Add from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import Close from '@mui/icons-material/Close';
import PushPin from '@mui/icons-material/PushPin';
import StickyNote2Outlined from '@mui/icons-material/StickyNote2Outlined';
import { useNavigate } from 'react-router-dom';
import TopBar from '../components/TopBar';
import SyncIndicator from '../components/SyncIndicator';
import { useNotes } from '../hooks';
import { createNote } from '../notes';

function plain(md) {
  return (md || '')
    .replace(/!\[[^\]]*]\([^)]*\)/g, '🖼 ')
    .replace(/^\s*[-*]\s+\[( |x)]\s*/gim, (_, c) => (c === ' ' ? '☐ ' : '☑ '))
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstImage(md) {
  const m = /!\[[^\]]*]\(([^)\s]+)/.exec(md || '');
  return m ? m[1] : null;
}

function fmt(iso) {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString();
}

function NoteCard({ note, onClick }) {
  const img = firstImage(note.content);
  const text = plain(note.content);
  return (
    <Card sx={{ breakInside: 'avoid', mb: 1.5 }}>
      <CardActionArea onClick={onClick}>
        {img && <Box component="img" src={img} alt="" sx={{ width: '100%', maxHeight: 180, objectFit: 'cover', display: 'block' }} />}
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Stack sx={{ alignItems: 'flex-start' }} direction="row" spacing={1}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1, lineHeight: 1.3 }}>
              {note.title || (text ? '' : 'Untitled')}
            </Typography>
            {note.pinned && <PushPin fontSize="small" sx={{ color: 'primary.main', transform: 'rotate(45deg)' }} />}
          </Stack>
          {text && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 0.5, display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
            >
              {text}
            </Typography>
          )}
          <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 1 }}>
            {fmt(note.updated_at)}
            {note.dirty ? ' · not synced' : ''}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}

export default function NotesList() {
  const notes = useNotes();
  const nav = useNavigate();
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    if (!notes) return [];
    const s = q.trim().toLowerCase();
    if (!s) return notes;
    return notes.filter((n) => `${n.title}\n${n.content}`.toLowerCase().includes(s));
  }, [notes, q]);

  const pinned = filtered.filter((n) => n.pinned);
  const others = filtered.filter((n) => !n.pinned);

  const newNote = async () => {
    const n = await createNote();
    nav(`/note/${n.id}`, { state: { isNew: true } });
  };

  const grid = (list) => (
    <Box sx={{ columnCount: { xs: 2, sm: 3, md: 4 }, columnGap: 1.5 }}>
      {list.map((n) => (
        <NoteCard key={n.id} note={n} onClick={() => nav(`/note/${n.id}`)} />
      ))}
    </Box>
  );

  return (
    <>
      <TopBar title={searching ? '' : 'Notes'}>
        {searching ? (
          <Box sx={{ position: 'absolute', left: 56, right: 96, display: 'flex' }}>
            <InputBase
              autoFocus
              placeholder="Search notes"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              sx={{ color: 'inherit', flex: 1, fontSize: 18 }}
            />
          </Box>
        ) : null}
        <IconButton
          color="inherit"
          aria-label={searching ? 'Close search' : 'Search'}
          onClick={() => {
            setSearching(!searching);
            setQ('');
          }}
        >
          {searching ? <Close /> : <SearchIcon />}
        </IconButton>
        <SyncIndicator />
      </TopBar>
      <Box sx={{ p: 1.5, pb: 12, maxWidth: 1200, mx: 'auto' }}>
        {notes && notes.length === 0 && (
          <Stack spacing={1} sx={{ alignItems: 'center', mt: 12, color: 'text.secondary' }}>
            <StickyNote2Outlined sx={{ fontSize: 72, color: 'primary.main' }} />
            <Typography variant="h6">No notes yet</Typography>
            <Typography variant="body2">Tap the + button to write your first note.</Typography>
          </Stack>
        )}
        {notes && notes.length > 0 && filtered.length === 0 && (
          <Typography color="text.secondary" align="center" sx={{ mt: 8 }}>
            No notes match “{q}”
          </Typography>
        )}
        {pinned.length > 0 && (
          <>
            <Typography variant="overline" color="text.secondary" sx={{ px: 1 }}>
              Pinned
            </Typography>
            {grid(pinned)}
            {others.length > 0 && (
              <Typography variant="overline" color="text.secondary" sx={{ px: 1 }}>
                Others
              </Typography>
            )}
          </>
        )}
        {grid(others)}
      </Box>
      <Fab
        color="primary"
        aria-label="New note"
        onClick={newNote}
        sx={{ position: 'fixed', right: 20, bottom: 'calc(20px + env(safe-area-inset-bottom))', width: 64, height: 64 }}
      >
        <Add fontSize="large" />
      </Fab>
    </>
  );
}
