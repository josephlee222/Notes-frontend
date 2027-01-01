import { useRef, useState } from 'react';
import { CircularProgress, IconButton, Tooltip } from '@mui/material';
import IosShare from '@mui/icons-material/IosShare';
import { useShell } from '../shell';
import { t } from '../../i18n';

const shares = (file) => !!navigator.canShare?.({ files: [file] });
// (Some name the type only once they have the file: this one is only to ask whether files of its kind can be shared.)
const type = (src) => `image/${/\.(\w+)$/.exec(src)[1].replace('jpg', 'jpeg')}`;

/** Hands the picture itself to another app, where the browser can do that. */
export default function ShareButton({ src, name, ...button }) {
  const { toast } = useShell();
  const file = useRef(null);
  const [busy, setBusy] = useState(false);
  const ext = src.split('.').pop();
  const called = (name || t('Image')).replace(new RegExp(`\\.${ext}$`, 'i'), '');
  if (!shares(new File([], `a.${ext}`, { type: type(src) }))) return null;
  const share = async () => {
    setBusy(true);
    try {
      file.current ||= await fetch(src)
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(r.status))))
        .then((blob) => new File([blob], `${called}.${ext}`, { type: blob.type }));
      await navigator.share({ files: [file.current] });
    } catch (e) {
      // Browsers open the sheet only just after a press, and the download may have taken longer.
      if (e.name === 'NotAllowedError') toast(t('Your picture is ready. Press Share again.'));
      else if (e.name !== 'AbortError') toast(file.current ? t("Couldn't share this picture.") : t("Couldn't load this picture."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Tooltip title={t('Share')}>
      <IconButton {...button} aria-label={t('Share')} aria-busy={busy} onClick={() => busy || share()}>
        {busy ? <CircularProgress color="inherit" size={24} /> : <IosShare />}
      </IconButton>
    </Tooltip>
  );
}
