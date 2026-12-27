import { useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { getNote } from '../db';
import { t, tn } from '../i18n';
import { isLocked } from '../lockedText';
import { useUploads } from './queue';
import { useFileCount } from './store';
import { UploadRows } from './UploadProgress';

// Which note a file is for. It opens, unless it is in Trash or gone.
function InNote({ id, onOpen }) {
  const [note, setNote] = useState(null);
  useEffect(() => {
    let alive = true;
    getNote(id).then((n) => alive && setNote(n), () => {});
    return () => {
      alive = false;
    };
  }, [id]);
  if (!note) return null;
  const title = isLocked(note) ? t('Locked note') : note.title || t('Untitled');
  const there = !note.deleted && !note.purge;
  return (
    <Typography variant="caption" component="div" noWrap={!there}>
      {there ? (
        // (40 px to tap, over the lines above and under it.)
        <Link component="button" type="button" underline="hover" noWrap onClick={onOpen} sx={{ font: 'inherit', display: 'block', maxWidth: '100%', textAlign: 'left', position: 'relative', py: '11px', my: '-11px' }}>
          {title}
        </Link>
      ) : (
        title
      )}
    </Typography>
  );
}

/** All files that aren't in their note yet, whichever note they are for: the only place for those of a note that is gone. */
export default function WaitingFiles({ open, onClose }) {
  const nav = useNavigate();
  const jobs = useUploads();
  const count = useFileCount();
  const elsewhere = Math.max(0, count - jobs.filter((j) => j.kept).length);
  const go = (to) => {
    onClose();
    nav(to);
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('Files not in their notes yet')}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
          {jobs.length || elsewhere ? t("They're kept on this device until they're in their note.") : t('No files are waiting.')}
        </Typography>
        <UploadRows jobs={jobs} note={(j) => <InNote id={j.noteId} onOpen={() => go(`/note/${j.noteId}`)} />} onStorage={() => go('/settings/storage')} />
        {elsewhere > 0 && (
          <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
            {tn(elsewhere, '{n} file is being sent by another window of the app.', '{n} files are being sent by another window of the app.')}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
      </DialogActions>
    </Dialog>
  );
}
