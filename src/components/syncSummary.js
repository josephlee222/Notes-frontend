// What the sync indicator says: offline, can't connect, error, changes waiting, syncing or synced.
import { useEffect, useState } from 'react';
import { useOnline, useSyncState } from '../hooks';
import { onNotesChanged } from '../sync';
import { getDirtyNotes } from '../db';

export function usePendingCount() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => getDirtyNotes().then((d) => alive && setN(d.filter((x) => x.title || x.content || x.encrypted || x.purge).length));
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
// message stays in `detail` for a Details link.
export function useSyncSummary() {
  const online = useOnline();
  const s = useSyncState();
  const pending = usePendingCount();
  const waiting = pending ? ` · ${pending} change${pending > 1 ? 's' : ''} waiting` : '';
  if (!online || s.status === 'offline') return { kind: 'offline', text: `Offline${waiting}` };
  if (s.status === 'unreachable') return { kind: 'unreachable', text: `Can't connect to the server${waiting}`, detail: s.error };
  if (s.status === 'error') return { kind: 'error', text: `Couldn't sync. Something went wrong on the server.`, detail: s.error };
  if (pending) return { kind: 'pending', text: `${pending} change${pending > 1 ? 's' : ''} waiting to sync` };
  if (s.status === 'syncing') return { kind: 'syncing', text: 'Syncing…' };
  if (s.lastSync) return { kind: 'synced', text: `Synced ${new Date(s.lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` };
  return { kind: 'idle', text: '' };
}
