// A block as it looks, for the guide: a picture, with nothing to press in it.
import { useEffect, useState } from 'react';
import { Box, GlobalStyles, Skeleton, useTheme } from '@mui/material';
import { language } from 'notes-kit/react';
import { lookVars, STYLES } from './editor/look.js';
import { pictureOf, shownFrom } from './editor/pictures.js';
import { loadWords } from './editor/words.js';

/** fields: what is chosen in it, where that isn't what it has at first. */
export default function BlockPicture({ type, fields }) {
  const theme = useTheme();
  const dark = theme.palette.mode === 'dark';
  const font = theme.typography.fontFamily;
  const spoken = language();
  const [picture, setPicture] = useState();
  useEffect(() => {
    let here = true;
    const draw = () => here && setPicture(pictureOf(type, { dark, font, language: spoken }, fields));
    // (How long a word is depends on its letters, so those have to be there.)
    Promise.all([loadWords(), document.fonts?.ready]).then(draw).catch((e) => {
      console.warn(`The block ${type} can't be drawn: ${e.message}`);
      if (here) setPicture(null);
    });
    return () => {
      here = false;
    };
  }, [type, fields, dark, font, spoken]);
  if (picture === null) return null;
  return (
    <>
      <GlobalStyles styles={{ ':root': lookVars(theme) }} />
      <style href="maker-blocks" precedence="blocks">{STYLES}</style>
      {picture ? (
        <Box
          component="svg"
          className="maker"
          role="img"
          aria-label={picture.label}
          viewBox={`${shownFrom} ${picture.width} ${picture.height}`}
          width={(picture.width * theme.look.size) / 100}
          height={(picture.height * theme.look.size) / 100}
          sx={{ display: 'block', maxWidth: '100%', height: 'auto', pointerEvents: 'none' }}
          dangerouslySetInnerHTML={{ __html: picture.html }}
        />
      ) : (
        <Skeleton variant="rounded" width={220} height={52} sx={{ borderRadius: '12px' }} />
      )}
    </>
  );
}
