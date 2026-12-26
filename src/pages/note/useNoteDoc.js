import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Api } from '../../api';
import { getNote, putNote } from '../../db';
import { decryptNote, encryptNote, getDek, isUnlocked, onLockChange } from '../../lock';
import { liveCovers } from '../../live';
import { mergeNote } from '../../merge';
import { migrateLockedNotes, purgeNote, updateNote } from '../../notes';
import { onNotesChanged, sync, withBase } from '../../sync';
import { useLatest } from '../../useLatest';
import { t } from '../../i18n';

// The open note's text and how it is kept: loading (from this device, a sync or the server),
// unlocking and decrypting, and saving typed changes half a second after typing stops.
//
// `latest` holds the text as typed (ahead of React state while the rich editor runs lazily) plus
// bookkeeping: loaded (text is the note's, safe to save), saved, deleted, writing (saves under way), and `seen`:
// the text this editor and the stored note last had in common. The stored note can change under an open editor (a
// sync brings another device's text, another tab saves); it differs from `seen` then, and that change is brought
// into the editor (takeIn), or first merged with what was typed here in the meantime (flush).
// `liveRef.current`, when set by the live session, hears every local edit. `showRef.current`, set by the page,
// puts a text in the open editor (see useShowText).
const textOf = (n) => ({ title: n.title || '', content: n.content || '' });
const sameText = (a, b) => a.title === b.title && a.content === b.content;
// All there is to a note but its text and what sync keeps with it, to see if the page has to change.
const TEXT = new Set(['title', 'content', 'encrypted', 'base_title', 'base_content', 'sent_hashes', 'updated_at', 'dirty']);
const aside = (n) => JSON.stringify(n, (k, v) => (TEXT.has(k) ? undefined : v));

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
      ? { ...textOf(initial), seen: textOf(initial), loaded: !initial.locked, deleted: false, saved: true }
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
        latest.current = { ...latest.current, loaded: false };
        if (!n.encrypted) {
          setTitle(n.title || '');
          setContent(n.content || '');
        }
        return;
      }
      if (latest.current.loaded && !latest.current.saved) return; // user already typing; keep their text
      setTitle(n.title || '');
      setContent(n.content || '');
      latest.current = { ...textOf(n), seen: textOf(n), loaded: true, deleted: false, saved: true };
    });
    return () => {
      alive = false;
    };
  }, [id, reload]);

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
      latest.current = { ...textOf(plain), seen: textOf(plain), loaded: true, deleted: false, saved: !!note.encrypted };
      setDecrypted(true);
      if (!note.encrypted) migrateLockedNotes();
    })();
    return () => {
      alive = false;
    };
  }, [note, unlocked, decrypted, toast]);

  // Shows a text that wasn't typed here: a restored version, a template, a table from its dialog, another
  // device's changes. It doesn't save by itself; pass the same text to change() if it should.
  const show = useCallback(
    (next, sel) => {
      const l = latest.current;
      const restoreCaret = showRef.current?.(l, next, sel);
      Object.assign(l, next);
      clearTimeout(contentTimer.current);
      // Drawn right away: a key pressed before React got to it would go into the old text, and undo this one.
      flushSync(() => {
        if (next.title !== undefined) setTitle(next.title);
        if (next.content !== undefined) setContent(next.content);
      });
      restoreCaret?.();
    },
    [showRef],
  );

  // The stored note as it is now, brought into the open page: its settings, and its text unless something typed
  // here isn't stored yet (saving it merges the two) or a live session brings the text.
  const composing = useRef(null);
  const takeIn = useCallback(async () => {
    const n = await getNote(id);
    const l = latest.current;
    if (!n || n.deleted || l.deleted || !noteRef.current || !!n.locked !== !!noteRef.current.locked) return;
    noteRef.current = n;
    setNote((x) => (x && aside(x) === aside(n) ? x : n));
    if (n.locked || !l.loaded || !l.saved || l.writing || liveCovers(id) || sameText(textOf(n), l.seen)) return;
    if (composing.current && composing.current === document.activeElement) return;
    l.seen = textOf(n);
    show(l.seen);
  }, [id, noteRef, show]);
  useEffect(() => onNotesChanged(takeIn), [takeIn]);

  // An input method (Japanese, Chinese...) in the middle of a word in a plain text field: a new text would break the
  // word off and leave its first half behind, so it waits. (The rich editor does this by itself.)
  useEffect(() => {
    const on = (e) => {
      composing.current = e.type === 'compositionstart' && e.target.tagName === 'TEXTAREA' ? e.target : null;
      if (e.type === 'compositionend') setTimeout(takeIn);
    };
    document.addEventListener('compositionstart', on);
    document.addEventListener('compositionend', on);
    return () => {
      document.removeEventListener('compositionstart', on);
      document.removeEventListener('compositionend', on);
    };
  }, [takeIn]);

  const flush = useCallback(async () => {
    clearTimeout(saveTimer.current);
    const l = latest.current;
    if (!l.loaded || l.deleted || l.saved) return;
    let patch;
    if (noteRef.current?.locked) {
      if (!getDek()) return; // relocked mid-edit: keep the change pending until unlocked
      const typed = textOf(l);
      patch = { title: '', content: '', encrypted: await encryptNote(typed) };
      l.saved = sameText(typed, l); // typed on while it was being encrypted: that is saved next
    } else {
      patch = (stored) => {
        const typed = textOf(l);
        const have = textOf(stored);
        // What a merge brings in shows next (takeIn): it is all that sets the stored text apart from this one.
        // A live session's text already has everyone's changes.
        const text = sameText(have, l.seen) || liveCovers(id) ? typed : mergeNote(l.seen, have, typed);
        Object.assign(l, { seen: typed, saved: true });
        return text;
      };
    }
    const { seen } = l;
    l.writing = (l.writing || 0) + 1;
    try {
      const n = await updateNote(id, patch);
      if (n) noteRef.current = n;
    } catch (e) {
      Object.assign(l, { seen, saved: false }); // not stored: it goes with the next save
      throw e;
    } finally {
      l.writing--;
    }
    await takeIn();
  }, [id, noteRef, takeIn]);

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
  // change in now.
  const refresh = useCallback(async () => {
    await sync().catch(() => {});
    await takeIn();
  }, [takeIn]);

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
