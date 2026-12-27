import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Api, MODULES_STALE } from '../../api';
import { composing } from '../../composition';
import { getNote, putNote } from '../../db';
import { encryptNote, getDek, isUnlocked, onLockChange, onLocking } from '../../lock';
import { openNote } from '../../lockedNotes';
import { isLocked, keepUnsent, readText, textOf } from '../../lockedText';
import { liveCovers } from '../../liveSessions';
import { mergeNote, sameText } from '../../merge';
import { owns, purgeNotes, restoreNote, untouched, updateNote, writable } from '../../notes';
import { copyOf, forgetCopy, keepCopy, onNotesChanged, sync, withBase } from '../../sync';
import { draftTyping, dropDraft, dropTyping, onSaveNow, restoreDrafts, withDraft, writeDraft } from '../../unsaved';
import { uploadsInto } from '../../uploads/queue';
import { useLatest } from '../../useLatest';
import { t } from '../../i18n';
import { isBlank, leftBlank, remember } from './blank';

// The open note's text and how it is kept: loading (from this device, a sync or the server),
// unlocking and decrypting, and saving typed changes half a second after typing stops, or every two seconds
// while it goes on. Nothing typed goes away silently: a note that can no longer be written in leaves its text in a
// copy (toCopy), storage that fails is said (unsaved) and tried again, and a note left empty goes to Trash.
//
// `latest` holds the text as typed (ahead of React state while the rich editor runs lazily) plus
// bookkeeping: loaded (text is the note's, safe to save), saved, deleted, writing (saves under way), typed (the last
// change was made here, not brought in from the stored note), and `seen`: the text this editor and the stored note last
// had in common (`sealed`: how that was stored, for a locked note). The stored note can change under an open editor (a
// sync brings another device's text, another tab saves); it differs from `seen` then, and that change is brought into
// the editor (takeIn), or first merged with what was typed here in the meantime (flush). It can also be locked or
// unlocked there: the stored note says how text is kept, not what this page last showed.
// `liveRef.current`, when set by the live session (useLiveSession), hears every local edit and gives saves their base.
// `showRef.current`, set by the page, puts a text in the open editor (see useShowText).
// All there is to a note but its text and what sync keeps with it, to see if the page has to change.
const TEXT = new Set(['title', 'content', 'encrypted', 'base_title', 'base_content', 'base_encrypted', 'base_settings', 'sent_hashes', 'edited_at', 'settings_at', 'updated_at', 'dirty']);
const aside = (n) => JSON.stringify(n, (k, v) => (TEXT.has(k) ? undefined : v));
// Whose Trash a note is in, as `missing` says it.
const inTrash = (n) => !!n?.deleted && !n.purge && (owns(n) ? 'trash' : 'theirs');
const PAUSE = 500;
const MAX_WAIT = 2000;
const RETRY = 4000;
// Why typed text wasn't stored in the note as it was read a moment ago (see storeText).
const LOST = 'lost'; // it can't be written in any more
const MOVED = 'moved'; // locked, unlocked or changed in between: look again
const NO_KEY = 'no key'; // it waits until the note is unlocked

/** isNew: the note was made to be opened here. onCopy(copyId, note, open): it can't be written in any more, and what
 *  was typed is in this copy; open says whether the page still shows it. */
export function useNoteDoc(id, initial, { toast, showRef, isNew, onCopy }) {
  const [note, setNote] = useState(initial);
  const [missing, setMissing] = useState(false); // false, 'gone', 'trash', 'theirs' (their owner's trash) or 'offline'
  const missingRef = useLatest(missing);
  const [reload, setReload] = useState(0);
  const [title, setTitle] = useState(initial?.title || '');
  const [content, setContent] = useState(initial?.content || '');
  const [unlocked, setUnlocked] = useState(isUnlocked());
  const [decrypted, setDecrypted] = useState(false);
  const [noKey, setNoKey] = useState(false); // locked with an earlier PIN than the one just entered
  const latest = useRef(
    initial
      ? { ...textOf(initial), seen: textOf(initial), loaded: !initial.locked, deleted: false, saved: true }
      : { title: '', content: '', loaded: false, deleted: false },
  );
  const saveTimer = useRef(null);
  const contentTimer = useRef(null);
  const flushRef = useRef(null); // flush, for what comes before it
  const noteRef = useLatest(note);
  const liveRef = useRef(null);
  const [unsaved, setUnsaved] = useState(false); // this device's storage refused the text
  const openRef = useRef(false);
  useEffect(() => {
    openRef.current = true;
    return () => {
      openRef.current = false;
    };
  }, []);
  const onCopyRef = useLatest(onCopy);
  const isNewRef = useLatest(isNew);
  useEffect(() => void forgetCopy(id), [id]);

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
      if (!n || n.deleted || n.purge) {
        if (n) setNote(n);
        setMissing(inTrash(n) || (navigator.onLine ? 'gone' : 'offline'));
        return;
      }
      setMissing(false);
      setNote(n);
      if (n.locked) {
        // Content shows only after unlocking and decrypting.
        if (!latest.current.sealed) latest.current = { title: '', content: '', loaded: false, deleted: false };
        return;
      }
      if (latest.current.loaded && !latest.current.saved) return; // user already typing; keep their text
      // What was typed here before and couldn't be stored comes back as typed text.
      const text = withDraft(n);
      setTitle(text.title);
      setContent(text.content);
      latest.current = { ...text, seen: textOf(n), loaded: true, deleted: false, saved: sameText(text, textOf(n)) };
      remember(latest.current);
      if (latest.current.saved) dropDraft(id);
      else flushRef.current();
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

  // Opens a locked note, if a key for it is here. Resolves to whether it did.
  const open = useCallback(
    () =>
      openNote(id).then(
        (got) => {
          if (got && !latest.current.loaded) {
            setTitle(got.text.title);
            setContent(got.text.content);
            latest.current = { ...got.text, seen: got.text, sealed: got.note.encrypted, loaded: true, deleted: false, saved: true };
            remember(latest.current);
            setNote(got.note);
          }
          if (got) {
            setDecrypted(true);
            setNoKey(false);
          }
          return !!got;
        },
        () => {
          setNoKey(!!getDek());
          return false;
        },
      ),
    [id],
  );
  useEffect(() => {
    if (note?.locked && !decrypted) open();
  }, [note?.locked, unlocked, decrypted, open]);

  // Shows a text that wasn't typed here: a restored version, a template, a table from its dialog, another
  // device's changes. It doesn't save by itself; put() does both. `own`: the person did it, so undo takes it back.
  const show = useCallback(
    (next, sel, own) => {
      const l = latest.current;
      const was = textOf(l);
      Object.assign(l, next);
      remember(l);
      const restoreCaret = showRef.current?.(was, next, sel, own);
      clearTimeout(contentTimer.current);
      // Drawn right away: a key pressed before React got to it would go into the old text, and undo this one.
      // (From l: the rich editor may just have added such a key to the text.)
      flushSync(() => {
        if (next.title !== undefined) setTitle(l.title);
        if (next.content !== undefined) setContent(l.content);
      });
      restoreCaret?.();
    },
    [showRef],
  );

  // The note can't be written in any more (made view-only, no longer shared, deleted by someone else): what is in
  // the editor goes to a note of this person's own, and the page goes there.
  const toCopy = useCallback(async () => {
    const l = latest.current;
    if (l.leaving) return;
    l.leaving = true;
    clearTimeout(saveTimer.current);
    const locked = !!noteRef.current?.locked;
    if (isBlank(l) || (locked && !getDek())) {
      l.deleted = true;
      setMissing('gone');
      return;
    }
    let text;
    let copy;
    try {
      do {
        text = textOf(l);
        copy = await keepCopy({ id }, locked ? { encrypted: await encryptNote(text) } : text);
      } while (!sameText(text, textOf(l)));
    } finally {
      l.leaving = false; // not stored: the next try is a new one
    }
    l.deleted = true;
    forgetCopy(id);
    dropDraft(id);
    if (copy) onCopyRef.current?.(copy, noteRef.current, openRef.current);
  }, [id, noteRef, onCopyRef]);

  // The stored note as it is now, brought into the open page: its settings, and its text unless something typed
  // here isn't stored yet (saving it merges the two) or a live session brings the text.
  const taking = useRef(0);
  const takeIn = useCallback(async () => {
    const turn = ++taking.current;
    const l = latest.current;
    const n = await getNote(id);
    const text = n && (n.encrypted && n.encrypted === l.sealed ? l.seen : await readText(n));
    // (Opening a locked note takes a moment, in which the note can change again.)
    if (turn !== taking.current || l !== latest.current || l.deleted) return;
    const gone = !n || n.deleted || n.purge;
    if (missingRef.current) {
      if (!gone) setReload((r) => r + 1); // it's back
      else if (!n || n.purge) setMissing((was) => (was === 'offline' ? was : 'gone')); // deleted for good meanwhile
      return;
    }
    if (!noteRef.current) return;
    const pending = l.loaded && !l.saved;
    if (copyOf(id) || (pending && !writable(n))) {
      toCopy();
      return;
    }
    if (gone) {
      if (!pending) setMissing(inTrash(n) || 'gone');
      return;
    }
    if (isLocked(n) !== isLocked(noteRef.current)) {
      // Locked or unlocked, here or on another device.
      if (pending || l.writing) {
        flushRef.current(); // stores what was typed the way the note is kept now, and that comes back here
        return;
      }
      setDecrypted(isLocked(n) && !!text);
      if (!text) {
        // Without the key there is nothing to show any more.
        l.loaded = false;
        show({ title: '', content: '' });
      } else if (!l.loaded) Object.assign(l, { seen: textOf(l), loaded: true, saved: true }); // was on the lock screen
    }
    // Another PIN was set on another device, with another key: hear of that now, which brings up the lock screen.
    if (!text && l.loaded && getDek()) window.dispatchEvent(new Event(MODULES_STALE));
    noteRef.current = n;
    setNote((x) => (x && aside(x) === aside(n) ? x : n));
    if (!text || !l.loaded || !l.saved || l.writing || liveCovers(id)) return;
    if (!sameText(text, l.seen)) {
      if (composing()) return; // the rest of this runs when the word is done, see below
      l.seen = textOf(text);
      l.typed = false;
      show(l.seen);
    }
    l.sealed = n.encrypted;
  }, [id, noteRef, missingRef, show, toCopy]);
  useEffect(() => onNotesChanged(takeIn), [takeIn]);

  useEffect(() => {
    const on = () => setTimeout(takeIn);
    document.addEventListener('compositionend', on);
    return () => document.removeEventListener('compositionend', on);
  }, [takeIn]);

  // Puts what is typed in the stored note, which may have changed since `seen`. Resolves to the note, or to why not.
  // What a merge brings in shows next (takeIn): it is all that sets the stored text apart from `seen` then.
  const storeText = useCallback(
    async (l) => {
      const now = await getNote(id);
      if (!writable(now)) return LOST;
      let typed = textOf(l);
      if (!isLocked(now)) {
        const n = await updateNote(
          id,
          (s) => {
            if (!writable(s) || isLocked(s)) return null;
            typed = textOf(l);
            l.saved = true;
            const have = textOf(s);
            // A live session's text already has everyone's changes, and it knows which of them the server has too.
            const live = liveRef.current?.base();
            if (live) return { ...typed, base_title: live.title, base_content: live.content, sent_hashes: undefined };
            return sameText(have, l.seen) ? typed : mergeNote(l.seen, have, typed);
          },
          () => (l.seen = typed),
        );
        return n || MOVED;
      }
      const have = getDek() && (now.encrypted === l.sealed ? l.seen : await readText(now));
      if (!have) {
        if (noteRef.current?.locked) return NO_KEY;
        // It was locked on another device, and the PIN wasn't entered on this one: it goes in when that happens.
        return (await updateNote(id, (s) => (isLocked(s) ? { unsent: keepUnsent(s.unsent, l.seen, typed) } : null), () => (l.seen = typed))) || MOVED;
      }
      const alone = sameText(have, l.seen);
      const encrypted = await encryptNote(alone ? typed : mergeNote(l.seen, have, typed));
      const n = await updateNote(
        id,
        (s) => (writable(s) && isLocked(s) && s.encrypted === now.encrypted ? { title: '', content: '', locked: true, encrypted } : null),
        () => Object.assign(l, { seen: typed, sealed: alone ? encrypted : null }),
      );
      return n || MOVED;
    },
    [id, noteRef],
  );

  const store = useCallback(async () => {
    const l = latest.current;
    l.since = 0;
    l.saved = true;
    l.writing = (l.writing || 0) + 1;
    let n;
    try {
      do n = await storeText(l);
      while (n === MOVED);
      if (n !== LOST && n !== NO_KEY) {
        // (When it was locked or unlocked elsewhere, the page still has to go over to that: takeIn.)
        if (isLocked(n) === isLocked(noteRef.current)) noteRef.current = n;
        if (l.saved) dropDraft(id);
        setUnsaved(false);
      }
    } catch (e) {
      console.warn('storing the note failed', e);
      l.saved = false;
      if (!noteRef.current?.locked) writeDraft(id, textOf(l), l.seen);
      setUnsaved(true);
      return;
    } finally {
      l.writing--;
    }
    if (n === LOST || n === NO_KEY) l.saved = false;
    if (n === LOST) await toCopy();
    else if (n !== NO_KEY) await takeIn().catch(() => {});
  }, [id, noteRef, storeText, takeIn, toCopy]);

  /** Stores what is typed; resolves once that is done. */
  const flush = useCallback(() => {
    clearTimeout(saveTimer.current);
    const l = latest.current;
    if (!l.loaded || l.deleted) return Promise.resolve();
    if (l.saved) return l.storing || Promise.resolve();
    const storing = store().finally(() => {
      if (l.storing === storing) l.storing = null;
    });
    l.storing = storing;
    return storing;
  }, [store]);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);
  // The app locks its notes again: what was just typed is stored first, while there still is a key.
  useEffect(() => onLocking(flush), [flush]);
  useEffect(() => {
    if (!unsaved) return undefined;
    const retry = setInterval(flush, RETRY);
    return () => clearInterval(retry);
  }, [unsaved, flush]);

  // The page may end now: a draft first, in case storing it doesn't get done.
  useEffect(
    () =>
      onSaveNow(() => {
        const l = latest.current;
        if (l.loaded && !l.deleted && (!l.saved || l.storing) && !noteRef.current?.locked) writeDraft(id, textOf(l), l.seen);
        return flush();
      }),
    [id, flush, noteRef],
  );
  // The same for what is being typed in a module's block, which isn't in the text yet.
  useEffect(() => {
    const on = () => {
      const l = latest.current;
      if (document.visibilityState !== 'hidden') dropTyping(id);
      else if (l.loaded && !l.deleted && !noteRef.current?.locked) draftTyping(id, textOf(l));
    };
    document.addEventListener('visibilitychange', on);
    return () => {
      document.removeEventListener('visibilitychange', on);
      dropTyping(id);
    };
  }, [id, noteRef]);

  // Unlocked again with the note still open: what waited for the key, and what changed meanwhile.
  useEffect(() => {
    if (unlocked) flush().then(takeIn);
  }, [unlocked, flush, takeIn]);

  // Left empty (see leftBlank). In Trash it has the text it held.
  const leaveBlank = useCallback(async () => {
    const l = latest.current;
    const n = noteRef.current;
    const goes = leftBlank(l, n, isNewRef.current);
    // Waiting for a picture: it shows in the lists, where a note nothing was ever put in doesn't.
    if (uploadsInto(id)) return flush().then(() => updateNote(id, (s) => (untouched(s) ? { edited_at: new Date().toISOString() } : null)));
    if (goes === 'stays' || liveRef.current) return flush();
    if (n.locked && !getDek()) return undefined;
    l.deleted = true; // nothing more to store from here
    clearTimeout(saveTimer.current);
    dropDraft(id);
    if (goes === 'gone') return purgeNotes([id]);
    const kept = n.locked ? { title: '', content: '', encrypted: await encryptNote(l.kept) } : l.kept;
    const now = await updateNote(id, (stored) => {
      const have = textOf(stored);
      if (!writable(stored) || stored.deleted || isLocked(stored) !== isLocked(n)) return null;
      // Written in on another device meanwhile: only what was here is emptied.
      if (n.locked && stored.encrypted !== l.sealed) return null;
      if (!n.locked && !sameText(have, l.seen) && !isBlank(have)) return mergeNote(l.seen, have, textOf(l));
      return { ...kept, deleted: true, deleted_at: new Date().toISOString() };
    });
    if (now?.deleted) toast(t('Empty note moved to trash'), { label: t('Undo'), onClick: () => restoreNote(id) });
    return undefined;
  }, [id, flush, noteRef, isNewRef, toast]);

  // Save on leave. When the address still is this note's, the page is only being drawn anew (another language, a
  // window made wider) and opens it again.
  useEffect(
    () => () => {
      const l = latest.current;
      if (!l.loaded || l.deleted) return;
      const stays = window.location.pathname === `/note/${id}`;
      (isBlank(l) && !stays ? leaveBlank() : flush())
        .then(() => {
          if (!l.saved && !l.deleted) setTimeout(() => restoreDrafts().catch(() => {}), RETRY); // storage failed: there is a draft
          return sync();
        })
        .catch(() => {});
    },
    [id, flush, leaveBlank],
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
    const l = latest.current;
    Object.assign(l, patch, { saved: false, typed: true, typedAt: Date.now(), since: l.since || Date.now() });
    remember(l);
    liveRef.current?.localEdit(patch);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, Math.min(PAUSE, Math.max(0, l.since + MAX_WAIT - Date.now())));
  };

  /** Text that comes from the page itself (a restored version, a template, a table from its dialog): shown and saved. */
  const put = (next) => {
    show(next, undefined, true);
    change(next);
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
    dropDraft(id);
  };

  return {
    note,
    setNote,
    missing,
    unsaved,
    title,
    setTitle,
    content,
    setContent,
    unlocked,
    setUnlocked,
    decrypted,
    noKey,
    open,
    latest,
    liveRef,
    flush,
    change,
    show,
    put,
    catchUp,
    discard,
    refresh,
  };
}
