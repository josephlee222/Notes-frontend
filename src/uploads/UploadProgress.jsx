import { useCallback } from 'react';
import { Box, CircularProgress, Collapse } from '@mui/material';
import { TransitionGroup } from 'react-transition-group';
import { useNavigate } from 'react-router-dom';
import { useOnline } from '../hooks';
import { tn } from '../i18n';
import { DUR, reducedMotion } from '../motion';
import { isActive, useUploads } from './queue';
import UploadRow from './UploadRow';

/** Rows of files, which open and close as files come and go. note(job): a line of its own under the file's name.
 *  onStorage: opens Settings › Storage, for files that have no room there. */
export function UploadRows({ jobs, note, onStorage }) {
  const online = useOnline();
  const timeout = reducedMotion() ? 0 : { enter: DUR.medium2, exit: DUR.short4 };
  return (
    <TransitionGroup component={null}>
      {jobs.map((j) => (
        <Collapse key={j.id} timeout={timeout}>
          <UploadRow job={j} state={j.state} sent={j.sent} rate={j.rate} kept={j.kept} status={j.status} stuck={j.stuck} online={online} onStorage={onStorage}>
            {note?.(j)}
          </UploadRow>
        </Collapse>
      ))}
    </TransitionGroup>
  );
}

// Files on their way into this note, with progress, speed and time left, and what can be done about one that doesn't
// get there. Lives in its own component so progress updates re-render only this card, never the editor.
export default function UploadProgress({ noteId }) {
  const jobs = useUploads(noteId);
  const online = useOnline();
  const nav = useNavigate();
  const onStorage = useCallback(() => nav('/settings/storage'), [nav]);
  const timeout = reducedMotion() ? 0 : { enter: DUR.medium2, exit: DUR.short4 };
  const label = online ? tn(jobs.length, 'Uploading {n} file', 'Uploading {n} files') : tn(jobs.length, '{n} file waiting to upload', '{n} files waiting to upload');
  return (
    <TransitionGroup component={null}>
      {jobs.length > 0 && (
        <Collapse key="card" timeout={timeout}>
          <Box role="group" aria-label={label} sx={{ mt: 2, maxWidth: 420, border: 1, borderColor: 'divider', borderRadius: '12px', px: 1.5, py: 0.25, bgcolor: 'background.paper' }}>
            <UploadRows jobs={jobs} onStorage={onStorage} />
          </Box>
        </Collapse>
      )}
    </TransitionGroup>
  );
}

// The Insert button's icon while files upload: overall progress for this note.
export function UploadRing({ noteId, children }) {
  const jobs = useUploads(noteId).filter(isActive);
  if (!jobs.length) return children;
  const total = jobs.reduce((s, j) => s + (j.total || 0), 0);
  const sent = jobs.reduce((s, j) => s + (j.sent || 0), 0);
  const busy = jobs.every((j) => j.state !== 'uploading');
  return <CircularProgress size={20} color="inherit" variant={busy ? 'indeterminate' : 'determinate'} value={total ? Math.max(4, (sent / total) * 100) : 0} />;
}
