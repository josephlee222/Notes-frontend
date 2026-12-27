import { useEffect, useState } from 'react';
import { AppBar, Box, Button, CircularProgress, Toolbar, Typography } from '@mui/material';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import { useParams } from 'react-router-dom';
import { Api } from '../api';
import Markdown from '../components/Markdown';
import { dateTime } from '../format';
import { t } from '../i18n';

export default function SharedNote() {
  const { shareId } = useParams();
  const [note, setNote] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    Api.shared(shareId)
      .then((n) => {
        setNote(n);
        document.title = `${n.title || t('Shared note')} · Cloud Notepad`;
      })
      .catch((e) => setError(e.status === 404 ? t('This note is no longer shared.') : e.status === 0 ? t('You are offline.') : e.message));
  }, [shareId]);
  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.paper' }}>
      <AppBar position="sticky" sx={{ pt: 'env(safe-area-inset-top)' }}>
        <Toolbar>
          <EditNoteRounded sx={{ color: 'primary.main', mr: 1.5 }} />
          {/* The page's heading, until the note brings its own. */}
          <Typography component={note ? 'div' : 'h1'} variant="h6" sx={{ flex: 1, fontWeight: 500 }} noWrap>
            {t('Shared note')}
          </Typography>
          <Button variant="contained" size="small" href="/">
            {t('Open Cloud Notepad')}
          </Button>
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ maxWidth: 860, mx: 'auto', py: 3, pl: 'calc(20px + var(--edge-l))', pr: 'calc(20px + var(--edge-r))' }}>
        {!note && !error && <CircularProgress />}
        {error && <Typography>{error}</Typography>}
        {note && (
          <>
            <Typography component="h1" variant="h4" sx={{ fontWeight: 600, mb: 0.5 }}>
              {note.title || t('Untitled')}
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
              {note.author_name ? `${t('By {name}', { name: note.author_name })} · ` : ''}
              {t('Updated {date}', { date: dateTime(note.updated_at) })}
            </Typography>
            <Markdown imageSizes={note.image_sizes}>{note.content}</Markdown>
          </>
        )}
      </Box>
    </Box>
  );
}
