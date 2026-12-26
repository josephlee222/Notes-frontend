import { useEffect, useMemo, useState } from 'react';
import { changeNote, getNote } from '../../db';
import { LiveSession } from '../../live';
import { sync, withBase } from '../../sync';

// Live-editing state updater that keeps the previous value when nothing visible changed (the server's
// last-seen times move on every exchange), so an unchanged session doesn't re-render the editor.
const liveKey = (v) => JSON.stringify(v, (k, x) => (k === 'seen_at' ? undefined : x));
const sameOr = (next) => (prev) => (prev.length === next.length && liveKey(prev) === liveKey(next) ? prev : next);

/**
 * Live editing: everyone with the note open types into one shared document and sees each other's
 * cursors. Runs while `enabled` (shared, unlocked notes). The session stays open while offline: edits
 * queue in the shared document and merge when back online.
 *
 * `doc` is useNoteDoc's result; `fields` gives the title and Markdown fields and the rich editor
 * (`richEd()` returns it when it shows this note). Returns the other people here and their cursors.
 */
export function useLiveSession({ id, enabled, doc, fields, userId }) {
  const { latest, liveRef, flush, show } = doc;
  const { titleRef, textRef, richEd } = fields;
  const [peers, setPeers] = useState([]);
  const [liveCursors, setLiveCursors] = useState([]);
  const titleCursors = useMemo(() => liveCursors.filter((c) => c.field === 'title'), [liveCursors]);
  const contentCursors = useMemo(() => liveCursors.filter((c) => c.field === 'content'), [liveCursors]);

  useEffect(() => {
    if (!enabled) return;
    const applyRemote = ({ title, content, sel }) => {
      show({ title, content }, sel);
      // Keep this device's copy current for offline use, without queueing a save of someone else's text.
      changeNote(id, (n) => {
        if (!n || n.dirty) return undefined;
        latest.current.seen = { title, content };
        return withBase({ ...n, title, content });
      });
    };
    const s = new LiveSession(id, {
      getSelection: () => {
        const el = textRef.current;
        const t = titleRef.current;
        const rd = richEd();
        if (rd?.hasFocus()) {
          const sel = rd.selection();
          return sel && { field: 'content', start: sel[0], end: sel[1] };
        }
        if (el && document.activeElement === el) return { field: 'content', start: el.selectionStart, end: el.selectionEnd };
        if (t && document.activeElement === t) return { field: 'title', start: t.selectionStart, end: t.selectionEnd };
        return null;
      },
      onJoin: async (remote) => {
        const l = latest.current;
        if (!l.loaded) return null;
        // Edits this device hasn't sent yet (typed just now, or made offline earlier) are saved first,
        // with the text they started from, so the server merges them with everyone else's.
        if (!l.saved) await flush();
        const local = await getNote(id);
        if (local?.dirty) {
          await sync().catch(() => {});
          const after = await getNote(id);
          if (after?.dirty) return { title: l.title, content: l.content }; // couldn't send: merge as typing
          return 'resync';
        }
        if (remote.title !== l.title || remote.content !== l.content) applyRemote(remote);
        return null;
      },
      onRemote: applyRemote,
      // Called after every exchange with the server (about once a second): only re-render when
      // someone joined, left or moved their cursor.
      onPeers: (p) => {
        setPeers(sameOr(p));
        setLiveCursors(sameOr(s.peerCursors()));
      },
      // Turned off, or this person's access changed: a sync finds out which.
      onEnd: () => {
        setPeers([]);
        sync();
      },
    });
    liveRef.current = {
      localEdit: (patch) => {
        s.setText(patch);
        if (s.peers.length) setLiveCursors(sameOr(s.peerCursors()));
      },
      setCursor: (sel) => s.setCursor(sel),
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
      liveRef.current = null;
      s.stop();
      setPeers([]);
      setLiveCursors([]);
    };
    // The session lives as long as the note is open and shared; the helpers it calls read refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, id]);

  // One entry per other person, however many tabs they have open.
  const editors = Object.values(peers.filter((p) => p.user_id !== userId).reduce((acc, p) => ({ ...acc, [p.user_id]: acc[p.user_id] || p }), {}));
  return { editors, titleCursors, contentCursors };
}
