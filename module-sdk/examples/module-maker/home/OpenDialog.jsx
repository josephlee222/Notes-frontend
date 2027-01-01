// Opening a module from a file: the button that chooses one (the app bar's own can't do that, see "The app bar" in the SDK's README), a place to drop it, and what is wrong with it.
// It closes with { key, name, missing, over } once the module is kept here.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import FileOpenOutlined from '@mui/icons-material/FileOpenOutlined';
import { t } from 'notes-kit/react';
import { Sheet } from '../ui/controls.jsx';
import { hereAs, takeIn, whyNot } from './actions.js';
import { hasFiles } from './drop.js';
import { openFile } from './openFile.js';

const MOST = 10 * 1024 * 1024; // as much as a package may have

/** file: one that was dropped on the page already. */
export function OpenDialog({ open, close, file: dropped }) {
  const [busy, setBusy] = useState(!!dropped);
  const [wrong, setWrong] = useState('');
  const [over, setOver] = useState(false);
  const [found, setFound] = useState(null); // what was in the file, while it is asked what to do with the one that is here already
  const input = useRef(null);

  async function bringIn(file) {
    try {
      if (file.size > MOST) throw Object.assign(new Error('Too big'), { code: 'too_big' });
      const { project, missing, packed } = await openFile(new Uint8Array(await file.arrayBuffer()));
      const here = hereAs(project.name);
      if (!here) return close({ ...(await takeIn(project, { packed })), missing });
      setFound({ project, missing, packed, here });
      setBusy(false);
    } catch (e) {
      setWrong(whyNot(e));
      setBusy(false);
    }
  }
  async function take(how) {
    setBusy(how.over ? 'over' : 'beside');
    setWrong('');
    try {
      close({ ...(await takeIn(found.project, { ...how, packed: found.packed })), missing: found.missing, over: !!how.over });
    } catch (e) {
      setWrong(whyNot(e));
      setBusy(false);
    }
  }
  const read = (file) => {
    if (!file || busy) return;
    setBusy(true);
    setWrong('');
    bringIn(file);
  };
  const begin = useEffectEvent(() => dropped && bringIn(dropped));
  useEffect(() => {
    const timer = setTimeout(() => begin()); // (once the sheet is there)
    return () => clearTimeout(timer);
  }, []);

  if (found) {
    const { name, version } = found.project;
    return (
      <Sheet
        open={open}
        onClose={() => close()}
        title={t('“{name}” is here already', { name })}
        width={520}
        actions={
          <>
            <Button variant="outlined" disabled={!!busy} loading={busy === 'beside'} onClick={() => take({ beside: true })}>{t('Keep both')}</Button>
            <Button variant="contained" autoFocus disabled={!!busy} loading={busy === 'over'} onClick={() => take({ over: found.here })}>{t('Replace it')}</Button>
          </>
        }
      >
        <Typography variant="body2" color="textSecondary">
          {t('Version {version} from the file can replace it. What is here now goes under its earlier versions then, so nothing is lost. Or keep both: the one from the file gets another name.', { version })}
        </Typography>
        <Box aria-live="polite">{wrong && <Alert severity="error" sx={{ mt: 2, borderRadius: '12px' }}>{wrong}</Alert>}</Box>
      </Sheet>
    );
  }
  return (
    <Sheet open={open} onClose={() => close()} title={t('Open a module')} width={520}>
      <Box
        onDragOver={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          read(e.dataTransfer.files[0]);
        }}
        sx={{
          mt: 1, px: 3, py: 4, borderRadius: '16px', border: '2px dashed', borderColor: over ? 'primary.main' : 'divider', bgcolor: over ? 'action.hover' : 'transparent', transition: 'background-color 150ms, border-color 150ms',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, textAlign: 'center',
        }}
      >
        <Box aria-hidden sx={{ width: 64, height: 64, borderRadius: '20px', display: 'grid', placeItems: 'center', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
          {busy ? <CircularProgress size={28} color="inherit" /> : <FileOpenOutlined sx={{ fontSize: 32 }} />}
        </Box>
        <Typography variant="body2" color="textSecondary" sx={{ maxWidth: 360 }}>
          {t('Choose the zip of a module that was made here, by you or by somebody else. Its project is in it, so you can go on with it.')}
        </Typography>
        <Button variant="contained" disabled={busy} onClick={() => input.current.click()} sx={{ minHeight: 40 }}>
          {busy ? t('Opening…') : t('Choose a file')}
        </Button>
        <input
          ref={input}
          type="file"
          accept=".zip,.json,application/zip,application/json"
          hidden
          data-testid="file"
          onChange={(e) => {
            read(e.target.files[0]);
            e.target.value = ''; // (so that the same file can be chosen again)
          }}
        />
        <Typography variant="caption" color="textSecondary" sx={{ '@media (hover: none)': { display: 'none' } }}>{t('or drop it here')}</Typography>
      </Box>
      <Box aria-live="polite">{wrong && <Alert severity="error" sx={{ mt: 2, borderRadius: '12px' }}>{wrong}</Alert>}</Box>
    </Sheet>
  );
}
