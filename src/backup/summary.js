// What an export or import came to, in a sentence, and what it is doing.
import { num, t, tn } from '../i18n';
import { isRunning } from './job';

const notes = (n) => tn(n, '{n} note', '{n} notes');
export const filesText = (n) => tn(n, '{n} file', '{n} files');

const SUMMARY = {
  export: (r) => (r.files ? t('Exported {notes} and {files}', { notes: notes(r.notes), files: filesText(r.files) }) : tn(r.notes, 'Exported {n} note', 'Exported {n} notes')),
  import(r) {
    if (r.notes) return r.files ? t('Imported {notes} and {files}', { notes: notes(r.notes), files: filesText(r.files) }) : tn(r.notes, 'Imported {n} note', 'Imported {n} notes');
    if (r.files) return tn(r.files, 'Added {n} file to notes you already have', 'Added {n} files to notes you already have');
    if (r.error) return t('Import failed');
    if (r.cancelled) return t('Import cancelled');
    return r.here || r.closed || r.locked ? t('Nothing new to import') : t('No notes found');
  },
};
const counted = (p) => ({ done: num(p.done), total: num(p.total) });
const PROGRESS = {
  export: (p) => (p?.total ? t('Getting pictures and files: {done} of {total}', counted(p)) : t('Collecting your notes…')),
  import: (p) => (p?.total ? t('{done} of {total} notes', counted(p)) : t('Reading the files…')),
};
export const failed = (kind, error) => (kind === 'export' ? t('Export failed: {error}', { error }) : t('Import failed: {error}', { error }));

/** Whether there is more to say about a result than the summary. */
export const problems = (r) => Object.entries(r).some(([k, v]) => (k === 'cancelled' && v) || (LEFT.has(k) && (Array.isArray(v) ? v.length : v)));
const LEFT = new Set(['error', 'locked', 'noFile', 'tooMuch', 'here', 'closed', 'opened', 'trashed', 'unreadable', 'tooLong', 'labels', 'other']);

/** Where a job (see job.js) stands, in a line. */
export function jobText({ kind, progress, result, error, ...rest }) {
  if (isRunning({ result, error, ...rest })) return PROGRESS[kind](progress);
  return error ? failed(kind, error.message) : SUMMARY[kind](result);
}
