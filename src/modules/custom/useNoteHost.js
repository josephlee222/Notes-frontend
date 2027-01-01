import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isAbout } from './bridge';
import { ServerContext } from './server';

/**
 * What a module's side panel or menu action needs from the open note, for useModuleFrame(): the context (which
 * note, and when its saved copy last changed), and what happens around its server calls. Modules read notes
 * from the server, so text typed here is saved there first, and changes a module makes show in the page at once.
 *   note, flush, refresh   from useNoteDoc()
 */
export function useNoteHost({ note, flush, refresh }) {
  const { id } = note;
  const permission = note.permission || 'owner';
  const { getNote, onNotesChanged, scheduleSync, sync, sendLive } = useContext(ServerContext);
  const [saved, setSaved] = useState({ id, at: note.updated_at });
  useEffect(() => {
    let alive = true;
    const look = async () => {
      const n = await getNote(id);
      if (alive && n && !n.dirty) setSaved((s) => (s.id === id && s.at === n.updated_at ? s : { id, at: n.updated_at }));
    };
    look();
    const off = onNotesChanged(look);
    return () => {
      alive = false;
      off();
    };
  }, [id, getNote, onNotesChanged]);
  const updated = saved.id === id ? saved.at : note.updated_at;
  const context = useMemo(() => ({ note: { id, permission, updated_at: updated } }), [id, permission, updated]);
  const before = useCallback(
    async (method, params) => {
      if ((params?.id || params?.ids) && !isAbout(id, method, params)) return;
      await flush();
      if ((await getNote(id))?.dirty) await sync();
      await sendLive(id, 1000); // (with others in the note the text goes another way)
    },
    [id, flush, getNote, sync, sendLive],
  );
  const after = useCallback((method, params) => (isAbout(id, method, params) ? refresh() : scheduleSync(200)), [id, refresh, scheduleSync]);
  return { context, before, after };
}
