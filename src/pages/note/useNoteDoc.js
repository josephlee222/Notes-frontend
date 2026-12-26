import { useCallback, useEffect, useRef, useState } from 'react';
import { Api } from '../../api';
import { getNote, putNote } from '../../db';
import { decryptNote, encryptNote, getDek, isUnlocked, onLockChange } from '../../lock';
import { migrateLockedNotes, purgeNote, updateNote } from '../../notes';
import { onNotesChanged, sync, withBase } from '../../sync';
import { useLatest } from '../../useLatest';
import { t } from '../../i18n';

// The open note's text and how it is kept: loading (from this device, a sync or the server),
// unlocking and decrypting, and saving typed changes half a second after typing stops.
//
// `latest` holds the text as typed (ahead of React state while the rich editor runs lazily) plus
// bookkeeping: loaded (text is the note's, safe to save), saved, deleted, base (updated_at the
// edit started from). `liveRef.current`, when set by the live session, hears every local edit.
// `showRef.current(text)`, set by the page, puts a text in the rich editor right away (see show()).
export function useNoteDoc(id, initial, { toast, showRef }) {
  const [note, setNote] = useState(initial);
  const [missing, setMissing] = useState(false);
  const [reload, setReload] = useState(0);
  const [title, setTitle] = useState(initial?.title || '');
  const [content, setContent] = useState(initial?.content || '');
  const [unlocked, setUnlocked] = useState(isUnlocked());
  const [decrypted, setDecrypted] = useState(false);
  const latest = useRef(
    initial
      ? { title: initial.title || '', content: initial.content || '', loaded: !initial.locked, deleted: false, saved: true }
      : { title: '', content: '', loaded: false, deleted: false },
  );
  const saveTimer = useRef(null);
  const contentTimer = useRef(null);
  const noteRef = useLatest(note);
  const liveRef = useRef(null);

  useEffect(() => onLockChange(() => setUnlocked(isUnlocked())), []);

  useEffect(() => {
    let alive = true;
    // A note opened from a link may not be on this device yet: sync, then ask the server, before giving up.
    const load = async () => {
      let n = await getNote(id);
      if (!n && navigator.onLine) {
        await sync().catch(() => {});
        n = await getNote(id);
        if (!n) {
          try {
            const remote = await Api.getNote(id);
            if (remote?.id) {
              n = withBase({ ...remote, dirty: false });
              await putNote(n);
              sync();
            }
          } catch {
            /* not found or no access */
          }
        }
      }
      return n;
    };
    load().then((n) => {
      if (!alive) return;
      if (!n || n.deleted) {
        setMissing(navigator.onLine ? 'gone' : 'offline');
        return;
      }
      setNote(n);
      if (n.locked) {
        // Content shows only after unlocking (and decrypting, for encrypted notes).
        latest.current = { ...latest.current, loaded: false, base: n.updated_at };
        if (!n.encrypted) {
          setTitle(n.title || '');
          setContent(n.content || '');
        }
        return;
      }
      if (latest.current.loaded && !latest.current.saved) return; // user already typing; keep their text
      setTitle(n.title || '');
      setContent(n.content || '');
      latest.current = { title: n.title || '', content: n.content || '', loaded: true, deleted: false, saved: true, base: n.updated_at };
    });
    return () => {
      alive = false;
    };
  }, [id, reload]);

  // Sync marks a note the server refused (too large, invalid) and clears the mark once it saves.
  useEffect(() => {
    if (!id) return;
    return onNotesChanged(async () => {
      const err = (await getNote(id))?.sync_error || null;
      setNote((x) => (x && (x.sync_error || null) !== err ? { ...x, sync_error: err } : x));
    });
  }, [id]);

  useEffect(() => {
    if (missing !== 'offline') return;
    const retry = () => {
      setMissing(false);
      setReload((r) => r + 1);
    };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [missing]);

  // Unlocked: decrypt (or, for notes locked before encryption existed, encrypt them now).
  useEffect(() => {
    if (!note?.locked || !unlocked || decrypted) return;
    let alive = true;
    (async () => {
      let plain = { title: note.title || '', content: note.content || '' };
      if (note.encrypted) {
        try {
          plain = await decryptNote(note.encrypted);
        } catch {
          toast(t("Couldn't decrypt this note"));
          return;
        }
      }
      if (!alive) return;
      setTitle(plain.title || '');
      setContent(plain.content || '');
      latest.current = { title: plain.title || '', content: plain.content || '', loaded: true, deleted: false, saved: !!note.encrypted, base: note.updated_at };
      setDecrypted(true);
      if (!note.encrypted) migrateLockedNotes();
    })();
    return () => {
      alive = false;
    };
  }, [note, unlocked, decrypted, toast]);

  const flush = useCallback(async () => {
    clearTimeout(saveTimer.current);
    const l = latest.current;
    if (!l.loaded || l.deleted || l.saved) return;
    const cur = noteRef.current;
    let patch = { title: l.title, content: l.content };
    if (cur?.locked) {
      if (!getDek()) return; // relocked mid-edit: keep the change pending until unlocked
      patch = { title: '', content: '', encrypted: await encryptNote(patch) };
    }
    l.saved = true;
    const n = await updateNote(id, patch);
    if (n) {
      noteRef.current = n;
      if (l.saved) l.base = n.updated_at;
    }
  }, [id, noteRef]);

  // Save on leave; drop notes left completely empty.
  useEffect(
    () => () => {
      const l = latest.current;
      if (!l.loaded || l.deleted) return;
      if (!l.title.trim() && !l.content.trim()) {
        purgeNote(id);
      } else {
        flush().then(() => sync());
      }
    },
    [id, flush],
  );

  // The open note was changed on the server from this page (a module's panel or menu action): bring the
  // change in now. Text still being typed stays as it is, and sync merges the two.
  const refresh = useCallback(async () => {
    await sync().catch(() => {});
    const n = await getNote(id);
    const l = latest.current;
    if (!n || n.deleted || l.deleted) return;
    noteRef.current = n;
    setNote(n);
    // Live notes get the text from their live session.
    if (n.locked || !l.loaded || !l.saved || liveRef.current) return;
    if (n.title !== l.title || n.content !== l.content) {
      Object.assign(l, { title: n.title || '', content: n.content || '', base: n.updated_at });
      setTitle(l.title);
      setContent(l.content);
    }
  }, [id, noteRef]);

  // `lazy`: the rich editor already shows the text, so the page needn't re-render on every keystroke;
  // it catches up once typing pauses.
  useEffect(() => () => clearTimeout(contentTimer.current), []);
  const change = (patch, lazy = false) => {
    if (patch.title !== undefined) setTitle(patch.title);
    // Going from or to empty changes what the page shows (templates, the checklist button): not lazy.
    if (patch.content !== undefined && lazy && content && patch.content) {
      clearTimeout(contentTimer.current);
      contentTimer.current = setTimeout(() => setContent(latest.current.content), 300);
    } else if (patch.content !== undefined) setContent(patch.content);
    Object.assign(latest.current, patch, { saved: false });
    liveRef.current?.localEdit(patch);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 500);
  };

  // Shows a text that wasn't typed here: a restored version, a template, a table from its dialog, another
  // device's changes. It doesn't save by itself; pass the same text to change() if it should.
  const show = useCallback((next) => {
    clearTimeout(contentTimer.current);
    if (next.title !== undefined) setTitle(next.title);
    if (next.content !== undefined) {
      setContent(next.content);
      showRef.current?.(next.content);
    }
    Object.assign(latest.current, next);
  }, [showRef]);

  // The rich editor may be ahead of `content` (lazy updates): show what was typed right away.
  const catchUp = () => {
    clearTimeout(contentTimer.current);
    setContent(latest.current.content);
  };

  // Moved to trash or left: nothing more to save.
  const discard = () => {
    latest.current.deleted = true;
    clearTimeout(saveTimer.current);
  };

  return {
    note,
    setNote,
    missing,
    title,
    setTitle,
    content,
    setContent,
    unlocked,
    setUnlocked,
    decrypted,
    setDecrypted,
    latest,
    liveRef,
    flush,
    change,
    show,
    catchUp,
    discard,
    refresh,
  };
}
