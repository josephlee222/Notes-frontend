// Upload manager: every file added to a note goes through here.
//
// - Big photos are made smaller first (shrink.js), so far fewer bytes go over a phone connection.
// - Two files upload at a time; the rest wait their turn.
// - Uploads belong to the app, not to the open editor: leaving the note doesn't stop them. When a file
//   finishes, the open editor for its note inserts it at the caret (registerInserter); if that note
//   isn't open any more, the file is added at the end of the note.
// - Files picked together are inserted in the order they were picked, whichever finishes first.
//
// useUploads(noteId) gives the editor the note's jobs for its progress card.
import { useSyncExternalStore } from 'react';
import { Api } from '../api';
import { holdUpdate } from '../appUpdate';
import { attachmentMarkdown } from '../components/attachments';
import { t } from '../i18n';
import { updateNote } from '../notes';
import { sessionSignal } from '../session';
import { shrinkPhoto } from './shrink';

const CONCURRENCY = 2;
const MEDIA = /^(image\/(jpeg|png|gif|webp)|audio\/)/;
const RATE_WINDOW_MS = 4000;

let jobs = []; // in the order they were added
const listeners = new Set();
const inserters = new Map(); // noteId -> (markdown) => void
let running = 0;
let seq = 0;

function emit() {
  jobs = [...jobs];
  listeners.forEach((l) => l());
}

function patch(job, changes) {
  Object.assign(job, changes);
  emit();
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const EMPTY = [];
const byNote = new Map(); // noteId -> [jobs snapshot, filtered list], so the hook returns stable arrays
function jobsFor(noteId) {
  const cached = byNote.get(noteId);
  if (cached && cached[0] === jobs) return cached[1];
  const list = jobs.filter((j) => j.noteId === noteId);
  const value = list.length ? list : EMPTY;
  byNote.set(noteId, [jobs, value]);
  return value;
}

export function useUploads(noteId) {
  return useSyncExternalStore(subscribe, () => jobsFor(noteId));
}

export const activeUploads = () => jobs.length;
holdUpdate(() => jobs.length > 0);
/** Whether files are still on their way into this note. */
export const uploadsInto = (noteId) => jobs.some((j) => j.noteId === noteId);

// The open editor for noteId inserts finished files at its caret. Returns an unregister function.
export function registerInserter(noteId, insert) {
  inserters.set(noteId, insert);
  return () => {
    if (inserters.get(noteId) === insert) inserters.delete(noteId);
  };
}

export function markdownFor(res, file) {
  if (res.kind === 'file') return attachmentMarkdown(res, file);
  const alt = (file?.name || '').replace(/\.[^.]+$/, '') || (res.kind === 'audio' ? t('recording', { ctx: 'name' }) : t('image', { ctx: 'name' }));
  return res.kind === 'audio' ? `![🎤 ${alt}](${res.url})` : `![${alt}](${res.url})`;
}

// Bytes per second over the last few seconds of progress events.
function rate(samples) {
  if (samples.length < 2) return 0;
  const a = samples[0];
  const b = samples[samples.length - 1];
  const dt = (b.at - a.at) / 1000;
  return dt >= 0.5 ? (b.loaded - a.loaded) / dt : 0;
}

async function run(job) {
  running++;
  try {
    let file = job.file;
    const media = MEDIA.test(file.type);
    if (media && file.type.startsWith('image/')) {
      patch(job, { state: 'preparing' });
      file = await shrinkPhoto(file);
      if (job.ctrl.signal.aborted) throw Object.assign(new Error('Cancelled'), { aborted: true });
      if (file !== job.file) patch(job, { originalSize: job.size, size: file.size, total: file.size });
    }
    patch(job, { state: 'uploading', startedAt: performance.now() });
    const samples = [];
    const res = await Api.upload(
      file,
      media ? undefined : 'file',
      (pct, loaded, total) => {
        const now = performance.now();
        samples.push({ at: now, loaded });
        while (samples.length > 2 && now - samples[0].at > RATE_WINDOW_MS) samples.shift();
        patch(job, { sent: loaded, total, state: loaded >= total ? 'processing' : 'uploading', rate: rate(samples) });
      },
      job.ctrl.signal,
    );
    job.resolve({ res });
  } catch (e) {
    job.resolve({ error: e });
  } finally {
    running--;
    pump();
  }
}

function pump() {
  for (const job of jobs) {
    if (running >= CONCURRENCY) break;
    if (job.state === 'waiting') run(job);
  }
}

async function deliver(noteId, markdown, notify) {
  const insert = inserters.get(noteId);
  if (insert) {
    insert(`\n${markdown}\n`);
    return;
  }
  // The note was closed meanwhile: add the file at its end.
  const n = await updateNote(noteId, (now) => {
    if (now.deleted || now.locked || now.encrypted) return null;
    const sep = !now.content ? '' : now.content.endsWith('\n') ? '\n' : '\n\n';
    return { content: `${now.content || ''}${sep}${markdown}\n` };
  });
  if (!n) {
    notify?.(t("Couldn't add the file: the note was closed, locked or deleted"));
    return;
  }
  const title = n.title || t('Untitled');
  notify?.(markdown.startsWith('[📎') ? t('Added a file to “{title}”', { title }) : t('Added a picture to “{title}”', { title }));
}

// Upload files into a note. notify(message) shows a toast (errors, or "added" when the note was closed).
export function addUploads(noteId, files, { notify } = {}) {
  let previous = Promise.resolve();
  for (const file of files) {
    const job = {
      id: ++seq,
      noteId,
      file,
      name: file.name || t('file', { ctx: 'name' }),
      type: file.type,
      size: file.size,
      total: file.size,
      sent: 0,
      rate: 0,
      state: 'waiting',
      ctrl: new AbortController(),
    };
    const done = new Promise((r) => (job.resolve = r));
    // Signed out, here or in another window: what still waits its turn must not go to the next account.
    sessionSignal().addEventListener('abort', () => cancelUpload(job.id), { once: true });
    // Insert in the order the files were picked.
    const ordered = previous.then(() => done);
    previous = ordered.then(
      async ({ res, error }) => {
        jobs = jobs.filter((j) => j !== job);
        emit();
        if (error) {
          if (!error.aborted) notify?.(t("Couldn't add {name}: {error}", { name: job.name, error: error.message }));
          else if (!job.ctrl.signal.aborted) notify?.(t('Upload of {name} stopped: {error}', { name: job.name, error: error.message }));
          return;
        }
        await deliver(noteId, markdownFor(res, { name: job.name }), notify);
      },
      () => {},
    );
    jobs.push(job);
  }
  emit();
  pump();
}

export function cancelUpload(jobId) {
  const job = jobs.find((j) => j.id === jobId);
  if (!job) return;
  job.ctrl.abort();
  if (job.state === 'waiting') {
    job.state = 'cancelled';
    job.resolve({ error: Object.assign(new Error('Cancelled'), { aborted: true }) });
  }
}

// Leaving or reloading the app would stop the uploads: ask first.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (jobs.every((j) => j.ctrl.signal.aborted)) return;
    e.preventDefault();
    e.returnValue = ''; // older engines need it set
  });
}
