import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { useAuth } from '../AuthContext';
import { SwitchRow } from '../components/SwitchRow';
import { formatBytes } from '../format';
import { commas, sentences, t, tn } from '../i18n';
import { hasPin } from '../lock';
import { Morph } from '../motion';
import { useLoad } from '../useReset';
import { saveFile } from '../saveFile';
import { exportNotes, gather } from './exportNotes';
import { cancelJob, dropJob, isRunning, startJob, useJob, useWatchJob } from './job';
import { LeftOut, LeftOutList, Progress, UnlockDialog } from './parts';
import { failed, filesText, jobText, problems } from './summary';

const whyFailed = (e) => (/^(NotReadable|QuotaExceeded)Error$/.test(e?.name) ? t("There's no room left on this device") : e?.message || String(e));

/** Saves all notes to a file: what goes in, how far it is, what was left out.
 *  leaving: before signing out, which deletes what only this device has. said: see startJob. */
export default function ExportDialog({ open, onClose, leaving = false, said }) {
  const { user } = useAuth();
  const job = useJob('export');
  const [withFiles, setWithFiles] = useState(true);
  const [unlocking, setUnlocking] = useState(false);
  const running = isRunning(job);
  const result = job?.result;
  useWatchJob(open);
  const { data: now, reload } = useLoad(open && !job, gather, []);

  const start = () =>
    startJob(
      'export',
      async (o) => {
        try {
          const made = await exportNotes({ ...o, withFiles });
          const name = `notes-${new Date().toLocaleDateString('sv')}.zip`; // 2026-12-27, as it is here
          saveFile(made.blob, name);
          return { ...made, name };
        } catch (e) {
          throw new Error(whyFailed(e));
        }
      },
      said,
    );
  const close = () => {
    if (leaving) cancelJob(); // (the question under this one is about what happens next)
    onClose();
  };
  const closed = () => {
    dropJob();
    setUnlocking(false);
  };
  const unlock = hasPin(user) && (
    <div>
      <Button size="small" color="inherit" variant="outlined" onClick={() => setUnlocking(true)} sx={{ minHeight: 40, mt: 1 }}>
        {result ? t('Unlock and export again') : t('Unlock')}
      </Button>
    </div>
  );
  const lost = (n) => tn(n, "{n} locked note hasn't been synced yet, and signing out deletes it.", "{n} locked notes haven't been synced yet, and signing out deletes them.");

  let title = t('Export notes');
  let body = null;
  let actions = null;
  if (running) {
    title = t('Exporting…');
    body = (
      <>
        <Progress progress={job.progress} text={jobText(job)} />
        {!leaving && <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>{t('You can close this and go on using the app.')}</Typography>}
      </>
    );
    actions = (
      <>
        <Button color="inherit" onClick={cancelJob}>
          {t('Cancel export')}
        </Button>
        {!leaving && <Button onClick={close}>{t('Close')}</Button>}
      </>
    );
  } else if (result) {
    title = jobText(job);
    body = (
      <Stack spacing={2}>
        <Typography color="textSecondary">{t('The file is called {name}. Your browser puts it with your other downloads.', { name: result.name })}</Typography>
        {problems(result) && (
          <LeftOutList>
            {result.locked > 0 && (
              <LeftOut action={unlock}>
                {sentences(tn(result.locked, '{n} locked note was left out.', '{n} locked notes were left out.'), leaving && result.unsent > 0 && lost(result.unsent))}
              </LeftOut>
            )}
            {result.noFile.length > 0 && (
              <LeftOut names={result.noFile}>
                {tn(result.noFile.length, "{n} file couldn't be downloaded. Its link in the note still leads to the server.", "{n} files couldn't be downloaded. Their links in the notes still lead to the server.")}
              </LeftOut>
            )}
            {result.tooMuch.length > 0 && (
              <LeftOut names={result.tooMuch}>
                {tn(result.tooMuch.length, "{n} file didn't fit: a zip file can hold {size}.", "{n} files didn't fit: a zip file can hold {size}.", { size: formatBytes(result.max + 1) })}
              </LeftOut>
            )}
          </LeftOutList>
        )}
      </Stack>
    );
    actions = (
      <>
        <Button color="inherit" onClick={() => saveFile(result.blob, result.name)}>
          {t('Download again')}
        </Button>
        <Button variant="contained" onClick={close} autoFocus>
          {t('Done')}
        </Button>
      </>
    );
  } else {
    const files = now?.files.size || 0;
    body = (
      <Stack spacing={2}>
        <Typography color="textSecondary">
          {t('All your notes in one zip, as Markdown files. You can import it here again, or open it in Obsidian and other apps.')}
        </Typography>
        {files > 0 && (
          <SwitchRow
            title={t('Include pictures and files')}
            hint={now.size == null ? filesText(files) : commas([filesText(files), formatBytes(now.size)])}
            checked={withFiles}
            onChange={setWithFiles}
          />
        )}
        {now?.locked.length > 0 && (
          <Alert severity={leaving && now.unsent ? 'warning' : 'info'}>
            {sentences(tn(now.locked.length, '{n} locked note will be left out.', '{n} locked notes will be left out.'), leaving && now.unsent > 0 && lost(now.unsent))}
            {unlock}
          </Alert>
        )}
        <Typography variant="body2" color="textSecondary">
          {t("Comments, earlier versions, notes in Trash and what modules have saved aren't included.")}
        </Typography>
        {job?.error && <Alert severity="error">{failed('export', job.error.message)}</Alert>}
      </Stack>
    );
    actions = (
      <>
        <Button color="inherit" onClick={close}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={start}>
          {t('Export')}
        </Button>
      </>
    );
  }

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="xs" slotProps={{ transition: { onExited: closed } }}>
      <DialogTitle aria-live="polite" sx={{ overflowWrap: 'anywhere' }}>
        {title}
      </DialogTitle>
      <DialogContent>
        <Morph on={`${running}|${!!result}|${!!now}`}>{body}</Morph>
      </DialogContent>
      <DialogActions>{actions}</DialogActions>
      <UnlockDialog
        open={unlocking}
        onClose={() => setUnlocking(false)}
        onUnlock={() => {
          setUnlocking(false);
          if (result) {
            dropJob();
            start();
          } else reload();
        }}
      />
    </Dialog>
  );
}
