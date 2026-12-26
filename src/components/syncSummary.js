// What the sync indicator says: offline, can't connect, error, changes waiting, syncing or synced.
import { useEffect, useState } from 'react';
import { useOnline, useSyncState } from '../hooks';
import { onNotesChanged } from '../sync';
import { getDirtyNotes } from '../db';
import { untouched } from '../notes';
import { timeOf } from '../format';
import { t, tn } from '../i18n';
import { useFileCount } from '../uploads/store';

export function usePendingCount() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => getDirtyNotes().then((d) => alive && setN(d.filter((x) => x.purge || !untouched(x)).length));
    load();
    const off = onNotesChanged(load);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return n;
}

// One line describing sync, for the drawer header. Server errors are put in plain words; the raw
// message stays in `detail` for a Details link. `files`: how many files aren't in their note yet.
export function useSyncSummary() {
  const online = useOnline();
  const s = useSyncState();
  const pending = usePendingCount();
  const files = useFileCount();
  const andFiles = files ? ` · ${tn(files, '{n} file waiting', '{n} files waiting')}` : '';
  const waiting = (pending ? ` · ${tn(pending, '{n} change waiting', '{n} changes waiting')}` : '') + andFiles;
  if (!online || s.status === 'offline') return { kind: 'offline', files, text: `${t('Offline')}${waiting}` };
  if (s.status === 'unreachable') return { kind: 'unreachable', files, text: `${t("Can't connect to the server")}${waiting}`, detail: s.error };
  if (s.status === 'error') return { kind: 'error', files, text: `${t("Couldn't sync. Something went wrong on the server.")}${andFiles}`, detail: s.error };
  if (pending) return { kind: 'pending', files, text: tn(pending, '{n} change waiting to sync', '{n} changes waiting to sync') + andFiles };
  if (files) return { kind: 'pending', files, text: tn(files, '{n} file waiting to upload', '{n} files waiting to upload') };
  if (s.status === 'syncing') return { kind: 'syncing', text: t('Syncing…') };
  if (s.lastSync) return { kind: 'synced', text: t('Synced {time}', { time: timeOf(new Date(s.lastSync)) }) };
  return { kind: 'idle', text: '' };
}
