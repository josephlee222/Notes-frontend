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

const whyFailed = (e) => (/^(NotReadable|QuotaExceeded)Error$/.test(e?.name) ? t('Not enough storage on this device') : e?.message || String(e));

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
  const lost = (n) => tn(n, '{n} unsynced locked note will be deleted when you sign out.', '{n} unsynced locked notes will be deleted when you sign out.');

  let title = t('Export notes');
  let body = null;
  let actions = null;
  if (running) {
    title = t('Exporting…');
    body = (
      <>
        <Progress progress={job.progress} text={jobText(job)} />
        {!leaving && <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>{t('Continues in the background when closed')}</Typography>}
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
        <Typography color="textSecondary">{t('Downloaded as {name}', { name: result.name })}</Typography>
        {problems(result) && (
          <LeftOutList>
            {result.locked > 0 && (
              <LeftOut action={unlock}>
                {sentences(tn(result.locked, '{n} locked note was skipped.', '{n} locked notes were skipped.'), leaving && result.unsent > 0 && lost(result.unsent))}
              </LeftOut>
            )}
            {result.noFile.length > 0 && (
              <LeftOut names={result.noFile}>
                {tn(result.noFile.length, "{n} file couldn't be downloaded. Its link still points to the server.", "{n} files couldn't be downloaded. Their links still point to the server.")}
              </LeftOut>
            )}
            {result.tooMuch.length > 0 && (
              <LeftOut names={result.tooMuch}>
                {tn(result.tooMuch.length, '{n} file was skipped: the zip limit is {size}.', '{n} files were skipped: the zip limit is {size}.', { size: formatBytes(result.max + 1) })}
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
          {t('Saves all notes as Markdown files in a zip, for import here or in apps like Obsidian.')}
        </Typography>
        {files > 0 && (
          <SwitchRow
            title={t('Include images and files')}
            hint={now.size == null ? filesText(files) : commas([filesText(files), formatBytes(now.size)])}
            checked={withFiles}
            onChange={setWithFiles}
          />
        )}
        {now?.locked.length > 0 && (
          <Alert severity={leaving && now.unsent ? 'warning' : 'info'}>
            {sentences(tn(now.locked.length, '{n} locked note will be skipped.', '{n} locked notes will be skipped.'), leaving && now.unsent > 0 && lost(now.unsent))}
            {unlock}
          </Alert>
        )}
        <Typography variant="body2" color="textSecondary">
          {t("Comments, version history, Trash and module data aren't included.")}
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
