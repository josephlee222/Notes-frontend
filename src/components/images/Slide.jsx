import { useEffect, useState } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { t } from '../../i18n';

const OPAQUE = /\.(jpe?g|bmp)(\?|#|$)/i; // (what is seen through needs a light ground: black lines on nothing)
const LARGEST = 960; // px: a copy that wide is of a larger picture

// Lets the memory of a large picture go at once. (An iPhone keeps it a while after the element is gone.)
const letGo = (img) => () => void setTimeout(() => img.isConnected || img.removeAttribute('src'));

/**
 * One picture of the viewer: at once the copy that the note shows, and over it the original, once that is ready to be
 * drawn. What moves is the [data-box] (stage.js).
 *
 *   fit     { w, h } on the screen, or null while its size isn't known
 *   sharp   the original is wanted: { zoom, dpr } says how large. Only for the picture that stands still in front.
 *   onSize  called with [w, h(, 1)] when a file says how large the picture is
 */
export default function Slide({ picture, i, left, fit, sharp, front, onSize }) {
  const { src, copy, name, size } = picture;
  const [copyIs, setCopyIs] = useState(null); // null, its width, or 'gone'
  const [whole, setWhole] = useState(null); // the original: null, 'wanted', 'here' or 'gone'
  const more = copy !== src && (copyIs === 'gone' || (copyIs && (size && !size[2] ? size[0] > copyIs : copyIs >= LARGEST) && fit && sharp && fit.w * sharp.zoom * sharp.dpr > copyIs * 1.05));
  if (sharp && more && !whole) setWhole('wanted');
  if (!sharp && whole) setWhole(null);
  // What there was no connection for is asked for again once there is one.
  const lost = copyIs === 'gone' || whole === 'gone';
  useEffect(() => {
    if (!lost) return undefined;
    const again = () => {
      setWhole(null);
      setCopyIs((is) => (is === 'gone' ? null : is));
    };
    addEventListener('online', again);
    return () => removeEventListener('online', again);
  }, [lost]);

  const failed = copyIs === 'gone' && (copy === src || whole === 'gone');
  const waiting = !failed && (!copyIs || whole === 'wanted');
  const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: 'inherit', display: 'block', color: 'transparent' };
  return (
    <Box data-i={i} aria-hidden={!front} style={{ left }} sx={{ position: 'absolute', top: 0, width: '100%', height: '100%', overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
      <Box data-box="" style={fit ? { width: fit.w, height: fit.h } : { opacity: 0, width: 1, height: 1 }} sx={{ gridArea: '1 / 1', position: 'relative', '[data-moving] &': { willChange: 'transform' } }}>
        {/* (A little smaller than the picture, or it would be a white line around it.) */}
        {!OPAQUE.test(src) && copyIs > 0 && <Box sx={{ position: 'absolute', inset: '1px', bgcolor: '#fff', opacity: 'var(--dark)' }} />}
        {!failed && (
          <Box
            component="img"
            src={copy}
            alt={name || t('Image')}
            draggable={false}
            decoding="sync"
            onLoad={({ currentTarget: { naturalWidth: w, naturalHeight: h } }) => {
              setCopyIs(w || 1);
              if (w && !size) onSize(i, w >= LARGEST && copy !== src ? [w, h, 1] : [w, h]);
            }}
            onError={() => setCopyIs('gone')}
            style={whole === 'here' ? { visibility: 'hidden' } : undefined}
            sx={{ ...fill, transition: 'visibility 0s 100ms' }}
          />
        )}
        {whole && whole !== 'gone' && (
          <Box
            component="img"
            ref={letGo}
            src={src}
            alt=""
            draggable={false}
            onLoad={({ currentTarget: img }) => {
              const show = () => {
                if (!img.isConnected) return;
                setWhole('here');
                onSize(i, [img.naturalWidth, img.naturalHeight]);
              };
              img.decode().then(show, show);
            }}
            onError={() => setWhole('gone')}
            style={whole === 'here' ? undefined : { opacity: 0 }}
            sx={fill}
          />
        )}
      </Box>
      {waiting && (
        <Box sx={{ gridArea: '1 / 1', display: 'flex', filter: 'drop-shadow(0 0 3px rgba(0,0,0,.7))', animation: 'vt-fade-in var(--dur-short4) 500ms backwards', ...(copyIs && { alignSelf: 'end', mb: 'calc(24px + env(safe-area-inset-bottom))' }) }}>
          <CircularProgress color="inherit" size={copyIs ? 28 : 40} aria-label={t('Loading')} />
        </Box>
      )}
      {failed && (
        <Typography role={front ? 'alert' : undefined} sx={{ gridArea: '1 / 1', p: 4, opacity: 0.8, textAlign: 'center' }}>
          {navigator.onLine ? t("Couldn't load this picture.") : t("Couldn't load this picture while offline.")}
        </Typography>
      )}
    </Box>
  );
}
