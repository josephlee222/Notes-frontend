import { useEffect, useMemo, useState } from 'react';
import { composing } from '../../composition';
import { changeNote, getNote } from '../../db';
import { LiveSession } from '../../live';
import { mergeNote, sameText } from '../../merge';
import { writable } from '../../notes';
import { sync, withBase } from '../../sync';
import { plainCaret } from './useShowText';

// Live-editing state updater that keeps the previous value when nothing visible changed (the server's
// last-seen times move on every exchange), so an unchanged session doesn't re-render the editor.
const liveKey = (v) => JSON.stringify(v, (k, x) => (k === 'seen_at' ? undefined : x));
const sameOr = (next) => (prev) => (prev.length === next.length && liveKey(prev) === liveKey(next) ? prev : next);

const NOBODY = [];
const DOWN_AFTER = 3000; // ms without an answer before the page says so: most hiccups are over by then
const textOf = (n) => ({ title: n.title || '', content: n.content || '' });

/**
 * Live editing: everyone with the note open types into one shared document and sees each other's
 * cursors. Runs while `enabled` (shared, unlocked notes). The session stays open while offline: edits
 * queue in the shared document and merge when back online.
 *
 * `doc` is useNoteDoc's result; `fields` gives the title and Markdown fields, the checklist (see plainCaret) and the
 * rich editor (`richEd()` returns it when it shows this note). Returns the other people here, their cursors, `down`: true
 * while the server doesn't answer, and `steps`: { undo, redo }, whether undo() has something typed here to take back or to
 * bring back (null while no session runs).
 *
 * While the session runs, and until its last text is stored, flush() saves the text with the session's base (what the
 * server has of it, `liveRef.current.base()`), so that ordinary sync can take over whenever the session ends.
 */
export function useLiveSession({ id, enabled, doc, fields, userId }) {
  const { latest, liveRef, flush, show, change } = doc;
  const { titleRef, textRef, richEd } = fields;
  const [peers, setPeers] = useState([]);
  const [liveCursors, setLiveCursors] = useState([]);
  const [down, setDown] = useState(false);
  const [steps, setSteps] = useState(null);
  const titleCursors = useMemo(() => liveCursors.filter((c) => c.field === 'title'), [liveCursors]);
  const contentCursors = useMemo(() => liveCursors.filter((c) => c.field === 'content'), [liveCursors]);

  useEffect(() => {
    // Ordinary saves again, once what the session left is stored with its base.
    const release = () => {
      const was = liveRef.current;
      return flush().finally(() => liveRef.current === was && (liveRef.current = null));
    };
    if (!enabled) {
      if (liveRef.current) release();
      return;
    }
    let downTimer = 0;
    let isDown = false;
    const applyRemote = ({ title, content, sel }) => {
      show({ title, content }, sel);
      // Keep this device's copy current for offline use, without queueing a save of someone else's text. (Text typed
      // here that isn't stored or sent yet takes theirs along when it is.)
      changeNote(id, (n) => {
        const l = latest.current;
        if (!n || n.dirty || !l.saved || s.pending.length) return undefined;
        l.seen = textOf(l);
        return withBase({ ...n, ...l.seen });
      });
    };
    const s = new LiveSession(id, {
      composing,
      getSelection: () => plainCaret(fields),
      onRemote: applyRemote,
      save: async () => {
        await flush();
        if (!(await getNote(id))?.dirty) return false;
        await sync().catch(() => {});
        return true;
      },
      mine: async () => {
        await flush();
        const n = await getNote(id);
        const l = latest.current;
        const have = n && !n.locked ? textOf(n) : l.seen;
        if (!sameText(have, l.seen)) {
          // A sync has just stored someone else's text, and it isn't on screen yet.
          const text = mergeNote(l.seen, have, textOf(l));
          l.seen = have;
          show(text);
        }
        return { text: textOf(l), base: typeof n?.base_content === 'string' ? { title: n.base_title || '', content: n.base_content } : l.seen };
      },
      // Called after every exchange with the server (about once a second): only re-render when
      // someone joined, left or moved their cursor.
      onPeers: (p) => {
        setPeers(sameOr(p));
        setLiveCursors(sameOr(s.peerCursors()));
      },
      onHistory: (now) => setSteps((was) => (was?.undo === now.undo && was.redo === now.redo ? was : now)),
      onStatus: (status) => {
        if (status !== 'live') {
          downTimer ||= setTimeout(() => setDown((isDown = true)), DOWN_AFTER);
          return;
        }
        clearTimeout(downTimer);
        downTimer = 0;
        if (!isDown) return;
        setDown((isDown = false));
        sync(); // the rest has been waiting too
      },
      // Live editing was turned off, or this person's access changed: the sync finds out which.
      onEnd: async () => {
        const l = latest.current;
        clearTimeout(downTimer);
        setDown(false);
        setSteps(null);
        setPeers([]);
        setLiveCursors([]);
        // Stored again even when it was: the note's base has moved on since. But not when a sync has already heard that
        // the note can't be written in any more: storing would make a copy then, and nothing they wrote is missing.
        if (s.joined && !(l.saved && (s.readOnly || !writable(await getNote(id))))) l.saved = false;
        await release();
        sync();
      },
    });
    liveRef.current = {
      base: () => (s.joined ? s.base : null),
      localEdit: (patch) => {
        s.setText(patch);
        if (s.peers.length) setLiveCursors(sameOr(s.peerCursors()));
      },
      setCursor: (sel) => s.setCursor(sel),
      // What the undo below can take back and bring back: { undo, redo }, or null while there is no session.
      history: () => (s.joined && !s.stopped && !s.readOnly ? { undo: s.history.canUndo(), redo: s.history.canRedo() } : null),
      // For the plain fields. True when it was dealt with here.
      undo: (redo) => {
        if (!s.joined || s.stopped || s.readOnly) return false;
        const done = s.undo(redo);
        if (done) {
          const { sel, ...text } = done;
          show(text, sel);
          change(text);
        }
        return true;
      },
    };
    s.start();
    const onSel = () => {
      const a = document.activeElement;
      const rd = richEd();
      if (rd && a && rd.dom?.contains(a)) {
        const sel = rd.selection();
        if (sel) s.setCursor({ field: 'content', start: sel[0], end: sel[1] });
      } else if (a && a === textRef.current) s.setCursor({ field: 'content', start: a.selectionStart, end: a.selectionEnd });
      else if (a && a === titleRef.current) s.setCursor({ field: 'title', start: a.selectionStart, end: a.selectionEnd });
      else if (!a?.closest?.('[data-checklist]')) s.setCursor(null); // checklist rows report their own
    };
    document.addEventListener('selectionchange', onSel);
    document.addEventListener('focusout', onSel);
    return () => {
      document.removeEventListener('selectionchange', onSel);
      document.removeEventListener('focusout', onSel);
      clearTimeout(downTimer);
      s.stop();
      setDown(false);
      setSteps(null);
      setPeers([]);
      setLiveCursors([]);
    };
    // The session lives as long as the note is open and shared; the helpers it calls read refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, id]);

  // One entry per other person, however many tabs they have open.
  const editors = Object.values(peers.filter((p) => p.user_id !== userId).reduce((acc, p) => ({ ...acc, [p.user_id]: acc[p.user_id] || p }), {}));
  return down ? { editors: NOBODY, titleCursors: NOBODY, contentCursors: NOBODY, down, steps } : { editors, titleCursors, contentCursors, down, steps };
}
