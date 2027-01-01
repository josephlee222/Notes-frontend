// The dialog behind pickPicture(): the pictures of the project, and the way to put in another one.
import { useEffect, useRef, useState } from 'react';
import { Box, ButtonBase, CircularProgress, LinearProgress, Typography } from '@mui/material';
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import { snack, t, trouble } from 'notes-kit/react';
import { setPicture } from '../model/project.js';
import { PICTURES_MOST } from '../state/store.js';
import { useProject } from '../state/useProject.jsx';
import { Sheet } from '../ui/controls.jsx';
import { pictureName, roomForPictures, shrink, sizeOfPictures } from './pictures.js';

const kb = (bytes) => Math.round(bytes / 1024);

export function PictureDialog({ open, close }) {
  const { project, change, editor } = useProject();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  const names = Object.keys(project.pictures);
  const used = sizeOfPictures(project);

  async function take(file) {
    if (!file || busy) return;
    setBusy(true);
    try {
      const { url, type } = await shrink(file, roomForPictures(editor.project));
      if (!here.current) return;
      const name = pictureName(file.name, type, Object.keys(editor.project.pictures));
      change((p) => setPicture(p, name, url));
      close(`pictures/${name}`);
    } catch (e) {
      if (here.current) setBusy(false);
      snack(e.code === 'too_big' ? t('There is no room left for more pictures in this module. Delete one first, in Details.') : trouble(e, t("This picture can't be read here. Try another one.")));
    }
  }
  const onDrop = (e) => {
    e.preventDefault();
    setOver(false);
    take([...e.dataTransfer.files].find((f) => f.type.startsWith('image/')));
  };
  return (
    <Sheet open={open} onClose={() => close()} title={t('Choose a picture')} width={520}>
      <Box
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget) || setOver(false)}
        onDrop={onDrop}
        onPaste={(e) => take([...e.clipboardData.files].find((f) => f.type.startsWith('image/')))}
        sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(132px, 30%), 1fr))', gap: 1.5, pt: 0.5 }}
      >
        <ButtonBase
          autoFocus
          disabled={busy}
          onClick={() => input.current.click()}
          sx={{ aspectRatio: '1', borderRadius: '16px', border: '2px dashed', borderColor: over ? 'primary.main' : 'divider', bgcolor: over ? 'action.hover' : 'transparent', flexDirection: 'column', gap: 1, px: 1, transition: 'background-color 200ms', '&:hover': { bgcolor: 'action.hover' } }}
        >
          {busy ? <CircularProgress size={28} /> : <AddPhotoAlternateOutlined sx={{ fontSize: 28, color: 'text.secondary' }} />}
          <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'center' }}>{busy ? t('Making it small…') : t('From this device')}</Typography>
        </ButtonBase>
        {names.map((name) => (
          <ButtonBase key={name} aria-label={name} onClick={() => close(`pictures/${name}`)} sx={{ aspectRatio: '1', borderRadius: '16px', overflow: 'hidden', bgcolor: 'action.hover', flexDirection: 'column', transition: 'box-shadow 200ms', '&:hover, &.Mui-focusVisible': { boxShadow: (theme) => `0 0 0 2px ${theme.palette.primary.main}` } }}>
            <Box component="img" src={project.pictures[name]} alt="" sx={{ flex: 1, minHeight: 0, width: '100%', objectFit: 'contain', p: 1 }} />
            <Typography variant="caption" color="textSecondary" noWrap sx={{ maxWidth: '100%', px: 1, pb: 0.75 }}>{name}</Typography>
          </ButtonBase>
        ))}
      </Box>
      <Box sx={{ mt: 2.5 }}>
        <LinearProgress variant="determinate" value={Math.min((used / PICTURES_MOST) * 100, 100)} aria-label={t('Room for pictures')} sx={{ height: 4, borderRadius: 1 }} />
        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1 }}>
          {t('{used} KB of {most} KB used. Pictures are made small, as they travel with the module.', { used: kb(used), most: kb(PICTURES_MOST) })}
        </Typography>
      </Box>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => (take(e.target.files[0]), (e.target.value = ''))} />
    </Sheet>
  );
}
