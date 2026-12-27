import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { useState } from 'react';
import { formatBytes } from '../../format';
import { t, tn } from '../../i18n';
import { describe, nameOf, placeKey } from './places';

const SHOWN = 5;

function Places({ places, user }) {
  const list = places.length > SHOWN + 1 ? places.slice(0, SHOWN) : places;
  const more = places.length - list.length;
  return (
    <Box component="ul" sx={{ listStyle: 'none', p: 0, my: 1.5, display: 'grid', gap: 1 }}>
      {list.map((p) => {
        const { Icon, title, more: about } = describe(p, user);
        return (
          <Box component="li" key={placeKey(p)} sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
            <Icon sx={{ fontSize: 20, mt: '2px', color: 'text.secondary' }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap>{title}</Typography>
              {about && (
                <Typography variant="body2" color="textSecondary">
                  {about}
                </Typography>
              )}
            </Box>
          </Box>
        );
      })}
      {more > 0 && (
        <Typography component="li" variant="body2" color="textSecondary" sx={{ pl: 4 }}>
          {tn(more, '+{n} more', '+{n} more')}
        </Typography>
      )}
    </Box>
  );
}

// What is lost where, in a sentence before the list of places.
function lossText(files, used) {
  if (used.every((f) => f.places.every((p) => p.type === 'history')))
    return files.length > 1 ? tn(used.length, '{n} of them will be missing in earlier versions of:', '{n} of them will be missing in earlier versions of:') : t('It will be missing in earlier versions of:');
  if (files.length > 1 && files.length === used.length) return t('They are still in use and will be missing here:');
  if (files.length > 1) return tn(used.length, '{n} of them is still in use and will be missing here:', '{n} of them are still in use and will be missing here:');
  return files[0].kind === 'image' ? t('This picture is still in use and will be missing here:') : t('This file is still in use and will be missing here:');
}

/** Asks before files are deleted for good: one question for all of them, which says what will miss them. locked: there
 *  are locked notes, whose old versions neither the server nor this device looks through. */
export default function DeleteFiles({ files: asked, open, locked, user, onClose, onDelete }) {
  const [files, setFiles] = useState(asked);
  if (open && files !== asked) setFiles(asked); // while the question fades out it still says what it was about
  if (!files.length) return null;
  const used = files.filter((f) => f.places.length);
  const places = [...new Map(used.flatMap((f) => f.places).map((p) => [placeKey(p), p])).values()];
  const maybe = files.some((f) => f.state === 'maybe');
  const doubt = maybe
    ? files.length > 1
      ? t("Some may be in locked notes, which can't be checked until you unlock them.")
      : t("It may be in a locked note. Those can't be checked until you unlock them.")
    : locked && files.some((f) => !f.places.length)
      ? t("Earlier versions of locked notes can't be checked.")
      : '';
  const size = formatBytes(files.reduce((sum, f) => sum + f.size, 0));
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="delete-files">
      <DialogTitle id="delete-files" sx={{ overflowWrap: 'anywhere' }}>
        {files.length > 1 ? tn(files.length, 'Delete {n} file?', 'Delete {n} files?') : t('Delete “{name}”?', { name: nameOf(files[0]) })}
      </DialogTitle>
      <DialogContent>
        {places.length > 0 && (
          <>
            <Typography>{lossText(files, used)}</Typography>
            <Places places={places} user={user} />
          </>
        )}
        {doubt && <Typography sx={{ mb: 1.5 }}>{doubt}</Typography>}
        <Typography color="textSecondary">{t("This frees up {size} and can't be undone.", { size })}</Typography>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" color="error" onClick={() => onDelete(files)}>
          {t('Delete')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
