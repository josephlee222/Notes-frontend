import { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import Markdown from '../../components/Markdown';
import { dateTime } from '../../format';
import { useNotes } from '../../hooks';
import { editedAt } from '../../noteFields';
import { t } from '../../i18n';
import { NOTE_FONT } from '../../noteText';
import { isBlank } from '../note/blank';
import { daysText } from './daysLeft';

/** A note in the trash, to read: its title and text as the reading view shows them. (They stay while the note leaves the
 *  trash and the page closes.) onRestore: says where the note is, with a button that restores it. */
export default function TrashedNote({ id, onRestore }) {
  const now = useNotes({ trash: true })?.find((n) => n.id === id);
  const [note, setNote] = useState(now);
  if (now && now !== note) setNote(now);
  if (!note) return null;
  const blank = !note.locked && isBlank({ title: '', content: note.content || '' });
  return (
    <Box sx={{ overflowWrap: 'anywhere' }}>
      {onRestore && (
        <Box role="note" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3, pl: 2, pr: 1, py: 1, borderRadius: '16px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
          <DeleteOutlined />
          <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
            {daysText(note)}
          </Typography>
          <Button color="inherit" onClick={onRestore} sx={{ flexShrink: 0 }}>
            {t('Restore')}
          </Button>
        </Box>
      )}
      <Typography variant="h5" component="h2" sx={{ fontFamily: NOTE_FONT, fontWeight: 600, lineHeight: 1.3 }}>
        {note.locked ? t('Locked note') : note.title || t('Untitled')}
      </Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5, mb: 2 }}>
        {t('Edited {date}', { date: dateTime(editedAt(note)) })}
      </Typography>
      {note.locked || blank ? (
        <Typography color="textSecondary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {note.locked && <LockOutlined fontSize="small" />}
          {note.locked ? t('Note is locked. Restore it to unlock and read it.') : t('No text')}
        </Typography>
      ) : (
        <Markdown imageSizes={note.image_sizes}>{note.content}</Markdown>
      )}
    </Box>
  );
}
