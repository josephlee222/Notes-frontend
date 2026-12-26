// The person's uploads for the Storage page: the server's list, what this device knows about them (uses.js), and
// deleting. Kept for as long as the app is open, so that Back from a note shows the list at once, where it was.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Api } from '../../api';
import { useAuth } from '../../AuthContext';
import { useOnline } from '../../hooks';
import { onLockChange } from '../../lock';
import { listTransition } from '../../motion';
import { allNotes } from '../../notes';
import { onSignOut, sessionEpoch } from '../../session';
import { onNotesChanged } from '../../sync';
import { allFiles, onFiles } from '../../uploads/store';
import { lookThrough, placesOf, stateOf } from './uses';

const last = { files: null, days: 0, device: null };
let deletions = 0;
onSignOut('storagePage', () => Object.assign(last, { files: null, device: null }));

// As many as the server takes at once.
const AT_ONCE = 1000;

/** What was found in the notes on this device, looked at again when one changes, or a file goes in one, or they are locked
 *  or unlocked. */
function useDevice() {
  const [device, setDevice] = useState(last.device);
  useEffect(() => {
    let turn = 0;
    const look = async () => {
      const mine = ++turn;
      const epoch = sessionEpoch();
      const found = await lookThrough(await allNotes(), await allFiles().catch(() => []));
      if (mine === turn && epoch === sessionEpoch()) setDevice((last.device = found));
    };
    look();
    const off = [onNotesChanged(look), onLockChange(look), onFiles(look)];
    return () => {
      turn = -1;
      off.forEach((f) => f());
    };
  }, []);
  return device;
}

// The service worker keeps pictures that were shown (vite.config.js): without this they would stay on the device.
async function forgetPictures(files) {
  if (!('caches' in window)) return;
  const kept = await caches.open('note-images');
  await Promise.all(files.map((f) => kept.delete(f.url, { ignoreSearch: true })));
}

/**
 * { files: [{ ...upload, places, state }] or null while they aren't there yet, locked, closed: how many notes are locked,
 *   and how many of them can't be looked at now, days: after how many the server deletes unused files (0: it doesn't), error, reload, remove(files) }
 */
export function useFiles() {
  const { updateUser } = useAuth();
  const online = useOnline();
  const device = useDevice();
  const [list, setList] = useState(last.files);
  const [error, setError] = useState('');

  const show = useCallback((files) => setList((last.files = files)), []);
  const reload = useCallback(() => {
    const epoch = sessionEpoch();
    const before = deletions;
    return Api.uploads().then(
      (r) => {
        if (epoch !== sessionEpoch() || before !== deletions) return; // (a list from before files were deleted has them still)
        last.days = r.unused_files_days;
        show(r.images);
        setError('');
        updateUser((u) => ({ ...u, storage_used: r.storage_used, storage_quota: r.storage_quota }));
      },
      (e) => setError(e.message),
    );
  }, [show, updateUser]);
  // (Once changes made here have been synced, the server knows better what is used than it did before.)
  const unsent = device?.unsent.size > 0;
  useEffect(() => {
    if (online) reload();
  }, [online, unsent, reload]);

  /** Deletes files for good. Rejects with those it got to gone from the list. */
  const remove = async (files) => {
    for (let i = 0; i < files.length; i += AT_ONCE) {
      const now = files.slice(i, i + AT_ONCE);
      const { storage_used } = await Api.deleteUploads(now.map((f) => f.id));
      const gone = new Set(now.map((f) => f.id));
      deletions++;
      listTransition(() => show(last.files.filter((f) => !gone.has(f.id))));
      updateUser((u) => ({ ...u, storage_used }));
      forgetPictures(now).catch(() => {});
    }
  };

  const files = useMemo(
    () =>
      list && device
        ? list.map((f) => {
            const places = placesOf(f, device);
            return { ...f, places, state: stateOf(places, device) };
          })
        : null,
    [list, device],
  );
  return { files, locked: device?.locked || 0, closed: device?.closed || 0, days: last.days, error, reload, remove };
}
