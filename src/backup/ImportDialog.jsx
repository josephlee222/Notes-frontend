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
          {t('Choose a folder')}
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
          {t('You can close this and go on using the app.')}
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
          <Typography color="textSecondary">
            {sentences(
              r.left > 0 && tn(r.left, "{n} note hasn't been added yet.", "{n} notes haven't been added yet."),
              t('Import the same files again to go on: notes you already have are skipped.'),
            )}
          </Typography>
        )}
        {nothing && <Typography color="textSecondary">{t('Choose Markdown or text files, a zip file or folder with them, or the zip file of a Google Keep export.')}</Typography>}
        {r.notes > 0 && <Typography color="textSecondary">{t('They keep their dates, so they may be further down your list.')}</Typography>}
        {problems(r) && (
          <LeftOutList>
            {r.here > 0 && <LeftOut>{tn(r.here, '{n} note was here already.', '{n} notes were here already.')}</LeftOut>}
            {r.closed > 0 && <LeftOut>{tn(r.closed, "{n} locked note is here already. It can't be compared until you unlock it, so it was left as it is.", "{n} locked notes are here already. They can't be compared until you unlock them, so they were left as they are.")}</LeftOut>}
            {r.locked > 0 && <LeftOut>{sentences(tn(r.locked, '{n} locked note was left out.', '{n} locked notes were left out.'), t('Import the same files again later to add what is missing.'))}</LeftOut>}
            {r.opened > 0 && <LeftOut>{tn(r.opened, "{n} note was locked when it was exported. It isn't locked now.", "{n} notes were locked when they were exported. They aren't locked now.")}</LeftOut>}
            {r.noFile.length > 0 && (
              <LeftOut names={r.noFile}>
                {sentences(
                  tn(r.noFile.length, "{n} file couldn't be added ({error}).", "{n} files couldn't be added ({error}).", { error: r.noFileWhy }),
                  t('Import the same files again later to add what is missing.'),
                )}
              </LeftOut>
            )}
            {r.tooLong.length > 0 && <LeftOut names={r.tooLong}>{tn(r.tooLong.length, '{n} note is too long to import.', '{n} notes are too long to import.')}</LeftOut>}
            {r.labels.length > 0 && <LeftOut names={r.labels}>{tn(r.labels.length, '{n} note had more or longer labels than a note can have. The rest was left out.', '{n} notes had more or longer labels than a note can have. The rest was left out.')}</LeftOut>}
            {r.unreadable.length > 0 && <LeftOut names={r.unreadable}>{tn(r.unreadable.length, "{n} file couldn't be read.", "{n} files couldn't be read.")}</LeftOut>}
            {r.trashed > 0 && <LeftOut>{tn(r.trashed, "{n} note from Google Keep's trash was left out.", "{n} notes from Google Keep's trash were left out.")}</LeftOut>}
            {r.other.length > 0 && <LeftOut names={r.other}>{tn(r.other.length, "{n} file was left out: it isn't a note, and no note uses it.", "{n} files were left out: they aren't notes, and no note uses them.")}</LeftOut>}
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
        <Typography color="textSecondary">{t('From an export of this app, from Obsidian and other apps with Markdown or text files, or from Google Keep.')}</Typography>
        <Typography variant="body2" color="textSecondary">
          {t('Choose the files, or a zip file or folder of them. Folders become labels, and notes you already have are skipped.')}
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
