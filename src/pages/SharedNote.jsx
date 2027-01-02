import { useEffect, useState } from 'react';
import { AppBar, Box, Button, CircularProgress, Toolbar, Typography } from '@mui/material';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import LinkOff from '@mui/icons-material/LinkOff';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import { useParams } from 'react-router-dom';
import { Api } from '../api';
import Markdown from '../components/Markdown';
import { dateTime } from '../format';
import { t } from '../i18n';
import { NOTE_FONT, PAGE_TITLE } from '../noteText';
import EmptyState from '../components/EmptyState';
import { TIGHT, tightButton } from '../components/edges';
import { usePageTitle } from '../usePageTitle';

// Why there is nothing to read behind a link, and what can be done about it.
const why = (e) =>
  e.status === 404
    ? { icon: LinkOff, title: t('Note no longer shared'), text: t('The owner unshared or deleted it. Ask them for a new link.') }
    : { icon: CloudOffOutlined, title: e.status === 0 ? t("You're offline") : t("Couldn't open note"), text: e.status === 0 ? t('Connect to the internet and try again.') : e.message };

export default function SharedNote() {
  const { shareId } = useParams();
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    Api.shared(shareId)
      .then(setNote)
      .catch(setError);
  }, [shareId, tries]);
  usePageTitle(note ? note.title || t('Shared note') : error && why(error).title);
  const retry = () => {
    setError(null);
    setTries((n) => n + 1);
  };
  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.paper' }}>
      <AppBar position="sticky" sx={{ pt: 'env(safe-area-inset-top)', containerType: 'inline-size' }}>
        <Toolbar sx={{ [TIGHT]: { py: 0.5 } }}>
          <EditNoteRounded sx={{ color: 'primary.main', mr: 1.5 }} />
          {/* The page's heading, until the note brings its own. */}
          <Typography component={note ? 'div' : 'h1'} variant="h6" sx={{ flex: 1, fontWeight: 500, [TIGHT]: { clipPath: 'inset(50%)' } }} noWrap>
            {t('Shared note')}
          </Typography>
          <Button variant="contained" size="small" href="/" sx={tightButton}>
            {t('Open Cloud Notepad')}
          </Button>
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ maxWidth: 860, mx: 'auto', py: 3, pl: 'calc(20px + var(--edge-l))', pr: 'calc(20px + var(--edge-r))' }}>
        {!note && !error && <CircularProgress />}
        {error && (
          <EmptyState {...why(error)} role="alert">
            {error.status !== 404 && (
              <Button variant="contained" onClick={retry} sx={{ mt: 1 }}>
                {t('Try again')}
              </Button>
            )}
          </EmptyState>
        )}
        {note && (
          <>
            <Typography component="h1" variant="h4" sx={{ fontFamily: NOTE_FONT, fontSize: PAGE_TITLE, fontWeight: 600, mb: 0.5, overflowWrap: 'break-word' }}>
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
