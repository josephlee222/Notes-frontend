import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { sentences, t, tn } from '../i18n';
import { Morph } from '../motion';
import { importNotes } from './importNotes';
import { cancelJob, dropJob, isRunning, startJob, useJob, useWatchJob } from './job';
import { LeftOut, LeftOutList, Progress, UnlockDialog } from './parts';
import { failed, jobText, problems } from './summary';

const FOLDERS = typeof HTMLInputElement !== 'undefined' && 'webkitdirectory' in HTMLInputElement.prototype;

/** Adds notes from files: what can be imported, how far it is, what became of it. said: see startJob. */
export default function ImportDialog({ open, onClose, said }) {
  const job = useJob('import');
  const files = useRef(null);
  const folder = useRef(null);
  const running = isRunning(job);
  const r = job?.result;
  useWatchJob(open);
  const [asking, setAsking] = useState(null); // for the PIN: { done() }, with which the import goes on
  const answer = () => {
    asking?.done();
    setAsking(null);
  };
  useEffect(() => () => asking?.done(), [asking]);

  const start = (e) => {
    const picked = [...e.target.files];
    e.target.value = '';
    if (!picked.length) return;
    dropJob();
    startJob('import', (o) => importNotes(picked, { ...o, unlock: () => new Promise((done) => setAsking({ done })) }), said);
  };
  const choose = (
    <>
      {FOLDERS && (
        <Button color="inherit" onClick={() => folder.current.click()}>
          {t('Choose folder')}
        </Button>
      )}
      <Button variant="contained" onClick={() => files.current.click()}>
        {t('Choose files')}
      </Button>
    </>
  );

  let title = t('Import notes');
  let body = null;
  let actions = null;
  if (running) {
    title = t('Importing…');
    body = (
      <>
        <Progress progress={job.progress} text={jobText(job)} />
        <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
          {t('Continues in the background when closed')}
        </Typography>
      </>
    );
    actions = (
      <>
        <Button color="inherit" onClick={cancelJob}>
          {t('Cancel import')}
        </Button>
        <Button onClick={onClose}>{t('Close')}</Button>
      </>
    );
  } else if (r) {
    const nothing = !r.notes && !r.files && !r.here && !r.closed && !r.locked && !r.error && !r.cancelled;
    title = jobText(job);
    body = (
      <Stack spacing={2}>
        {r.error && <Alert severity="error">{r.notes || r.files ? failed('import', r.error) : r.error}</Alert>}
        {(r.error || r.cancelled) && (
          <Typography>
            {sentences(
              r.left > 0 && tn(r.left, "{n} note hasn't been imported.", "{n} notes haven't been imported."),
              t('Import the same files again to continue. Existing notes are skipped.'),
            )}
          </Typography>
        )}
        {nothing && <Typography color="textSecondary">{t('Choose Markdown or text files (also in a zip or folder), or a Google Keep export zip.')}</Typography>}
        {r.notes > 0 && <Typography color="textSecondary">{t('Notes keep their dates and may appear lower in the list.')}</Typography>}
        {problems(r) && (
          <LeftOutList>
            {r.here > 0 && <LeftOut>{tn(r.here, '{n} note already exists.', '{n} notes already exist.')}</LeftOut>}
            {r.closed > 0 && <LeftOut>{tn(r.closed, "{n} locked note already exists and was skipped, because it can't be compared while locked.", "{n} locked notes already exist and were skipped, because they can't be compared while locked.")}</LeftOut>}
            {r.locked > 0 && <LeftOut>{sentences(tn(r.locked, '{n} locked note was skipped.', '{n} locked notes were skipped.'), t('Import the same files again to add missing content.'))}</LeftOut>}
            {r.opened > 0 && <LeftOut>{tn(r.opened, '{n} previously locked note was imported unlocked.', '{n} previously locked notes were imported unlocked.')}</LeftOut>}
            {r.noFile.length > 0 && (
              <LeftOut names={r.noFile}>
                {sentences(
                  tn(r.noFile.length, "{n} file couldn't be added ({error}).", "{n} files couldn't be added ({error}).", { error: r.noFileWhy }),
                  t('Import the same files again to add missing content.'),
                )}
              </LeftOut>
            )}
            {r.tooLong.length > 0 && <LeftOut names={r.tooLong}>{tn(r.tooLong.length, '{n} note is too long to import.', '{n} notes are too long to import.')}</LeftOut>}
            {r.labels.length > 0 && <LeftOut names={r.labels}>{tn(r.labels.length, '{n} note had too many or too long labels. Some labels were skipped.', '{n} notes had too many or too long labels. Some labels were skipped.')}</LeftOut>}
            {r.unreadable.length > 0 && <LeftOut names={r.unreadable}>{tn(r.unreadable.length, "{n} file couldn't be read.", "{n} files couldn't be read.")}</LeftOut>}
            {r.trashed > 0 && <LeftOut>{tn(r.trashed, "{n} note in Google Keep's trash was skipped.", "{n} notes in Google Keep's trash were skipped.")}</LeftOut>}
            {r.other.length > 0 && <LeftOut names={r.other}>{tn(r.other.length, '{n} file was skipped: not a note, and not used in any note.', '{n} files were skipped: not notes, and not used in any note.')}</LeftOut>}
          </LeftOutList>
        )}
      </Stack>
    );
    actions = nothing ? choose : (
      <Button variant="contained" onClick={onClose} autoFocus>
        {t('Done')}
      </Button>
    );
  } else {
    body = (
      <Stack spacing={2}>
        <Typography color="textSecondary">{t('Supports exports from this app and Google Keep, and Markdown or text files, e.g. from Obsidian.')}</Typography>
        <Typography variant="body2" color="textSecondary">
          {t('Choose files, a zip or a folder. Folders become labels, and existing notes are skipped.')}
        </Typography>
        {job?.error && <Alert severity="error">{failed('import', job.error.message)}</Alert>}
      </Stack>
    );
    actions = choose;
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" slotProps={{ transition: { onExited: () => dropJob() } }}>
      <DialogTitle aria-live="polite" sx={{ overflowWrap: 'anywhere' }}>
        {title}
      </DialogTitle>
      <DialogContent>
        <Morph on={`${running}|${!!r}`}>{body}</Morph>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', rowGap: 1 }}>
        {!running && actions === choose && (
          <Button color="inherit" onClick={onClose}>
            {t('Cancel')}
          </Button>
        )}
        {actions}
      </DialogActions>
      <UnlockDialog open={!!asking} onClose={answer} onUnlock={answer} />
      <input ref={files} type="file" hidden multiple accept=".zip,.md,.markdown,.txt,.json,application/zip,text/markdown,text/plain,application/json" onChange={start} />
      <input ref={folder} type="file" hidden multiple webkitdirectory="" onChange={start} />
    </Dialog>
  );
}
