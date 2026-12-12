import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputBase,
  Paper,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import PushPin from '@mui/icons-material/PushPin';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import FormatBold from '@mui/icons-material/FormatBold';
import FormatItalic from '@mui/icons-material/FormatItalic';
import Title from '@mui/icons-material/Title';
import FormatListBulleted from '@mui/icons-material/FormatListBulleted';
import FormatListNumbered from '@mui/icons-material/FormatListNumbered';
import CheckBoxOutlined from '@mui/icons-material/CheckBoxOutlined';
import Code from '@mui/icons-material/Code';
import FormatQuote from '@mui/icons-material/FormatQuote';
import LinkIcon from '@mui/icons-material/Link';
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import ShareOutlined from '@mui/icons-material/ShareOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import { Chip, Divider, ListItemIcon, Menu, MenuItem, Skeleton } from '@mui/material';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { HistoryDialog, LabelsDialog, ReminderDialog, ShareDialog } from '../components/NoteDialogs';
import { toggleTask } from '../components/Markdown';
import { putNote } from '../db';
import TopBar from '../components/TopBar';
import Markdown from '../components/Markdown';
import { getNote } from '../db';
import { deleteNote, purgeNote, restoreNote, updateNote } from '../notes';
import { MountOnOpen, noteVtProps, useEnterClass, useMotionNav, useTransitionHold } from '../motion';
import { darken, lighten, alpha, useTheme } from '@mui/material/styles';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import HubOutlined from '@mui/icons-material/HubOutlined';
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import CommentsPanel from '../components/CommentsPanel';
import { Avatar, AvatarGroup } from '@mui/material';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import UnarchiveOutlined from '@mui/icons-material/UnarchiveOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import LockOpenOutlined from '@mui/icons-material/LockOpenOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import MicNoneOutlined from '@mui/icons-material/MicNoneOutlined';
import BrushOutlined from '@mui/icons-material/BrushOutlined';
import { createNote, NOTE_COLORS, noteColor } from '../notes';
import { ColorDialog, DrawingDialog, VoiceDialog } from '../components/MediaDialogs';
import { dateTime } from '../format';
import LockGate from '../components/LockGate';
import { SetPinDialog } from '../components/LockSettings';
import { decryptNote, encryptNote, getDek, hasPin, isUnlocked, onLockChange } from '../lock';
import { migrateLockedNotes } from '../notes';
import { useAuth } from '../AuthContext';
import { useNotes, useOnline } from '../hooks';
import { useContained, usePane } from '../components/pane';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import Link from '@mui/icons-material/Link';
import TableEditor, { findTableAt } from '../components/TableEditor';
import { Api } from '../api';
import { useShell } from '../components/shell';
import { sync, withBase } from '../sync';
import { LiveSession } from '../live';
import { initials } from '../people';
import { getPref, usePref } from '../prefs';
import MarkdownField, { CursorLayer } from '../components/MarkdownField';
import GrowTextarea, { GROW_SX } from '../components/GrowTextarea';
import ChecklistEditor, { isChecklist, itemForLine } from '../components/ChecklistEditor';
import NotesRounded from '@mui/icons-material/NotesRounded';
import TemplateStarter from '../components/TemplateStarter';
import { AttachmentStrip, UploadProgress, attachmentMarkdown } from '../components/Attachment';
import { MAX_UPLOAD_MB } from '../config';
import AttachFileRounded from '@mui/icons-material/AttachFileRounded';
import InsertSheet from '../components/InsertSheet';
import AddRounded from '@mui/icons-material/AddRounded';
import { colorOf, useLabelPrefs } from '../labels';
import { ColorDot } from '../components/LabelsSection';
import Page from '../components/Page';
import LinkDialog from '../components/LinkDialog';
import TextFieldsRounded from '@mui/icons-material/TextFieldsRounded';
import DataObjectRounded from '@mui/icons-material/DataObjectRounded';

// The rich text editor (TipTap) is its own chunk, fetched when a note opens in it; with the editor
// chosen in Settings it starts loading as soon as this page does.
const loadRich = () => import('../editor/WysiwygEditor');
const WysiwygEditor = lazy(loadRich);
if (getPref('editor') === 'rich') loadRich();
// Very long notes open in the Markdown editor, which stays quick at any length.
const RICH_MAX = 200000;
const WIKI_BEFORE = /\[\[([^\]\n|]{0,40})$/;
const LINE_BLOCKS = { '## ': ['heading', 2], '- ': ['bulletList'], '- [ ] ': ['taskList'], '1. ': ['orderedList'], '> ': ['blockquote'] };

// Live-editing state updater that keeps the previous value when nothing visible changed (the server's
// last-seen times move on every exchange), so an unchanged session doesn't re-render the editor.
// Lower-case text per note object (notes are replaced, never edited in place), for backlink search.
const lowered = new WeakMap();
const lowerContent = (n) => {
  let c = lowered.get(n);
  if (c === undefined) lowered.set(n, (c = n.content.toLowerCase()));
  return c;
};
const liveKey = (v) => JSON.stringify(v, (k, x) => (k === 'seen_at' ? undefined : x));
const sameOr = (next) => (prev) => (prev.length === next.length && liveKey(prev) === liveKey(next) ? prev : next);

// Which formats are on at the rich editor's caret, as one string so the page re-renders only when it changes.
const ACTIVE = ['bold', 'italic', 'heading', 'bulletList', 'taskList', 'orderedList', 'blockquote', 'code', 'link'];
function useRichActive(editor) {
  const [v, setV] = useState('');
  useEffect(() => {
    if (!editor) return undefined;
    const f = () => setV(ACTIVE.filter((n) => editor.isActive(n)).join(' '));
    editor.on('transaction', f);
    queueMicrotask(f);
    return () => {
      editor.off('transaction', f);
      setV('');
    };
  }, [editor]);
  return v;
}

export default function Editor() {
  const { id } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const { toast } = useShell();
  const labelPrefs = useLabelPrefs();
  const initial = loc.state?.note?.id === id ? loc.state.note : null;
  const [note, setNote] = useState(initial);
  const [missing, setMissing] = useState(false);
  const [reload, setReload] = useState(0);
  const [title, setTitle] = useState(initial?.title || '');
  const [content, setContent] = useState(initial?.content || '');
  // Notes open ready to edit unless the person chose preview in Settings.
  const [preview, setPreview] = useState(
    () => initial?.permission === 'view' || (getPref('editor') !== 'rich' && getPref('openIn') === 'preview' && !loc.state?.isNew && loc.state?.focusLine == null && !!(initial ? initial.title || initial.content : true)),
  );
  const [mdStyling] = usePref('mdStyling');
  // Rich text (beta, Settings › Editor) or Markdown; the note menu switches one note to its source.
  const [editorPref] = usePref('editor');
  const [source, setSource] = useState(false);
  const richRef = useRef(null);
  const [richEditor, setRichEditor] = useState(null);
  const [tooBig, setTooBig] = useState(false);
  if (!tooBig && content.length > RICH_MAX) setTooBig(true);
  const rich = editorPref === 'rich' && !source && !tooBig;
  const richOn = useRef(rich);
  richOn.current = rich;
  // The rich editor once it's loaded and showing this note, else null.
  const richEd = () => (richOn.current && richRef.current?.editor ? richRef.current : null);
  const richActive = useRichActive(rich ? richEditor : null);
  const isOn = (name) => rich && richActive.split(' ').includes(name);
  // Switching between rich text and the Markdown source keeps the caret at the same place in the text.
  const carry = useRef(null);
  const switchSource = (next) => {
    const rd = richEd();
    const el = textRef.current;
    carry.current = rd ? rd.selection() : el ? [el.selectionStart, el.selectionEnd] : selRef.current;
    clearTimeout(contentTimer.current);
    setContent(latest.current.content);
    setSuggest(null);
    setSource(next);
  };
  useEffect(() => {
    const sel = carry.current;
    if (!sel) return;
    if (rich) {
      if (!richEditor) return;
      carry.current = null;
      richRef.current?.select(sel[0], sel[1]);
      return;
    }
    carry.current = null;
    requestAnimationFrame(() => {
      const el = textRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(sel[0], sel[1]);
      selRef.current = sel;
    });
  }, [rich, richEditor]);
  const [linkEdit, setLinkEdit] = useState(null);
  const openLink = () => {
    const rd = richEd();
    if (!rd) return insert('[', '](https://)', 'link text');
    const ed = rd.editor;
    setLinkEdit({ href: ed.getAttributes('link').href || '', hasText: !ed.state.selection.empty || ed.isActive('link') });
  };
  const caretRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lockWarning, setLockWarning] = useState(null);
  const lockConfirmed = useRef(false);
  const [menuEl, setMenuEl] = useState(null);
  const [dialog, setDialog] = useState(loc.state?.openDialog || null);
  const theme = useTheme();
  const { user } = useAuth();
  const [unlocked, setUnlocked] = useState(isUnlocked());
  const textRef = useRef(null);
  const titleRef = useRef(null);
  const selRef = useRef(null);
  const fileRef = useRef(null);
  const attachRef = useRef(null);
  const latest = useRef(
    initial
      ? { title: initial.title || '', content: initial.content || '', loaded: !initial.locked, deleted: false, saved: true }
      : { title: '', content: '', loaded: false, deleted: false },
  );
  const saveTimer = useRef(null);
  const noteRef = useRef(initial);
  noteRef.current = note;
  const [decrypted, setDecrypted] = useState(false);
  const others = useNotes();
  const online = useOnline();
  const [commentQuote, setCommentQuote] = useState(null);
  const sideComments = useMediaQuery('(min-width:840px)');
  // With the side panel open, selecting text in the note quotes it in the next comment.
  useEffect(() => {
    if (!sideComments || dialog !== 'comments') return;
    const onSel = () => {
      const r = richEd();
      const el = textRef.current;
      let t;
      if (r) {
        if (!r.hasFocus()) return;
        t = r.selectedText().trim();
      } else {
        if (!el || document.activeElement !== el) return;
        t = el.selectionEnd > el.selectionStart ? el.value.slice(el.selectionStart, el.selectionEnd).trim() : '';
      }
      setCommentQuote(t ? t.replace(/\s+/g, ' ').slice(0, 300) : null);
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, [sideComments, dialog]);
  const pane = usePane();
  const contained = useContained();
  const motionNav = useMotionNav();
  // Back to the list: the editor shrinks into the note's card (phones) or the pane slides away.
  const closeNote = () => motionNav.closeNote(id, location.search);
  // Entry animations of the body and the tool bar play when they swap (preview <-> edit), not while
  // the whole page is arriving in a transition.
  const firstEnter = useEnterClass(true);
  const [swap, setSwap] = useState({ preview, on: false });
  if (swap.preview !== preview) setSwap({ preview, on: true });
  const enter = (cls) => (swap.on || firstEnter ? cls : undefined);
  // Wide editors (about 900px of their own, beside the list when in a pane) get more tools in the bar.
  const wideBar = useMediaQuery(pane ? '(min-width:1360px)' : '(min-width:900px)');
  const [suggest, setSuggest] = useState(null); // { query, start } while typing [[...
  const [tableEdit, setTableEdit] = useState(null);
  const [insertOpen, setInsertOpen] = useState(false);
  const [textMode, setTextMode] = useState(false);
  const clFocus = useRef(false);
  useEffect(() => {
    clFocus.current = false; // only focus the checklist right after switching to it
  });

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
      if (!n.title && !n.content) setPreview(false);
      if (n.permission === 'view') setPreview(true);
      latest.current = { title: n.title || '', content: n.content || '', loaded: true, deleted: false, saved: true, base: n.updated_at };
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
          toast("Couldn't decrypt this note");
          return;
        }
      }
      if (!alive) return;
      setTitle(plain.title || '');
      setContent(plain.content || '');
      latest.current = { title: plain.title || '', content: plain.content || '', loaded: true, deleted: false, saved: !!note.encrypted, base: note.updated_at };
      setDecrypted(true);
      setPreview(getPref('editor') !== 'rich' && getPref('openIn') === 'preview' && loc.state?.focusLine == null);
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
  }, [id]);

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

  // `lazy`: the rich editor already shows the text, so the page needn't re-render on every keystroke;
  // it catches up once typing pauses.
  const contentTimer = useRef(null);
  useEffect(() => () => clearTimeout(contentTimer.current), []);
  const change = (patch, lazy = false) => {
    if (patch.title !== undefined) setTitle(patch.title);
    // Going from or to empty changes what the page shows (templates, the checklist button): not lazy.
    if (patch.content !== undefined && lazy && content && patch.content) {
      clearTimeout(contentTimer.current);
      contentTimer.current = setTimeout(() => setContent(latest.current.content), 300);
    } else if (patch.content !== undefined) setContent(patch.content);
    Object.assign(latest.current, patch, { saved: false });
    if (liveRef.current) {
      liveRef.current.setText(patch);
      if (liveRef.current.peers.length) setLiveCursors(sameOr(liveRef.current.peerCursors()));
    }
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 500);
  };

  const insert = (before, after = '', placeholder = '') => {
    const r = richEd();
    if (r) {
      // The rich editor takes Markdown snippets (uploads, tables) as formatted blocks; "[[" is typed.
      if (before === '[[' && !after) r.insertText('[[');
      else r.insertMarkdown(before + placeholder + after);
      return;
    }
    const content = latest.current.content;
    const el = textRef.current;
    // Use the caret if the editor has focus, else the last caret position, else the end.
    const sel = el && document.activeElement === el ? [el.selectionStart, el.selectionEnd] : selRef.current || [content.length, content.length];
    const start = Math.min(sel[0], content.length);
    const end = Math.min(sel[1], content.length);
    const picked = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + picked + after + content.slice(end);
    selRef.current = [start + before.length + picked.length + after.length, start + before.length + picked.length + after.length];
    change({ content: next });
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + picked.length);
    });
  };

  const linePrefix = (prefix) => {
    const r = richEd();
    if (r) {
      const [cmd, arg] = LINE_BLOCKS[prefix] || [];
      if (cmd) r.command(cmd, arg);
      return;
    }
    const content = latest.current.content;
    const el = textRef.current;
    const start = el ? el.selectionStart : content.length;
    const lineStart = content.lastIndexOf('\n', start - 1) + 1;
    const next = content.slice(0, lineStart) + prefix + content.slice(lineStart);
    change({ content: next });
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length);
    });
  };

  const uploadFiles = async (files) => {
    const list = [...files];
    if (!list.length) return;
    if (!navigator.onLine) {
      toast('Adding files needs an internet connection');
      return;
    }
    const big = list.filter((f) => f.size > MAX_UPLOAD_MB * 1024 * 1024);
    if (big.length) toast(`${big.length === 1 ? big[0].name : `${big.length} files`} ${big.length === 1 ? 'is' : 'are'} too big. Files can be up to ${MAX_UPLOAD_MB} MB.`);
    const ok = list.filter((f) => !big.includes(f));
    if (!ok.length) return;
    setUploading({ name: ok[0].name, pct: 0, i: 0, n: ok.length });
    try {
      for (const [i, f] of ok.entries()) {
        setUploading({ name: f.name, pct: 0, i, n: ok.length, size: f.size });
        const media = /^(image\/(jpeg|png|gif|webp)|audio\/)/.test(f.type);
        const res = await Api.upload(f, media ? undefined : 'file', (pct) => setUploading((u) => u && { ...u, pct }));
        const alt = f.name.replace(/\.[^.]+$/, '') || 'image';
        if (res.kind === 'file') insert(`\n${attachmentMarkdown(res, f)}\n`);
        else insert(res.kind === 'audio' ? `\n![🎤 ${alt}](${res.url})\n` : `\n![${alt}](${res.url})\n`);
      }
    } catch (e) {
      toast(`Couldn't add the file: ${e.message}`);
    } finally {
      setUploading(false);
    }
  };

  const readOnly = note?.permission === 'view';
  // Opened from an AI app: say so once, point at History (every AI edit saves a version), then tidy the
  // address so a reload or a shared link doesn't say it again.
  const fromAi = useRef(new URLSearchParams(loc.search).get('from') === 'ai');
  useEffect(() => {
    if (!fromAi.current || !note) return;
    fromAi.current = false;
    const canUndo = !readOnly && !note.locked;
    toast('Opened from your AI app', canUndo ? { label: 'History', onClick: () => setDialog('history') } : undefined);
    window.history.replaceState(window.history.state, '', loc.pathname); // the router needn't re-render for this
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note]);
  const isOwner = !note?.permission || note.permission === 'owner';
  const shared = !!note && (note.collaborator_count > 0 || !isOwner);

  // Live editing: everyone with the note open types into one shared document and sees each other's cursors.
  const [peers, setPeers] = useState([]);
  const [liveCursors, setLiveCursors] = useState([]);
  const titleCursors = useMemo(() => liveCursors.filter((c) => c.field === 'title'), [liveCursors]);
  const contentCursors = useMemo(() => liveCursors.filter((c) => c.field === 'content'), [liveCursors]);
  const liveRef = useRef(null);
  const pendingSel = useRef(null);
  // The session stays open while offline: edits queue in the shared document and merge when back online.
  const liveOk = shared && !!note && !note.locked && !note.encrypted && !note.deleted;
  useEffect(() => {
    if (!liveOk) return;
    const applyRemote = ({ title: t, content: c, sel }) => {
      setTitle(t);
      setContent(c);
      Object.assign(latest.current, { title: t, content: c });
      const el = sel?.field === 'title' ? titleRef.current : textRef.current;
      if (sel && el && document.activeElement === el) pendingSel.current = sel;
      // Keep this device's copy current for offline use, without queueing a save of someone else's text.
      getNote(id).then((n) => n && !n.dirty && putNote(withBase({ ...n, title: t, content: c })));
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
      onJoin: async (doc) => {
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
        if (doc.title !== l.title || doc.content !== l.content) applyRemote(doc);
        return null;
      },
      onRemote: applyRemote,
      // Called after every exchange with the server (about once a second): only re-render when
      // someone joined, left or moved their cursor.
      onPeers: (p) => {
        setPeers(sameOr(p));
        setLiveCursors(sameOr(s.peerCursors()));
      },
      onEnd: () => setPeers([]),
    });
    liveRef.current = s;
    s.start();
    const onSel = () => {
      const a = document.activeElement;
      const rd = richEd();
      if (rd && a && rd.dom?.contains(a)) {
        const sel = rd.selection();
        if (sel) s.setCursor({ field: 'content', start: sel[0], end: sel[1] });
      } else if (a && a === textRef.current) s.setCursor({ field: 'content', start: a.selectionStart, end: a.selectionEnd });
      else if (a && a === titleRef.current) s.setCursor({ field: 'title', start: a.selectionStart, end: a.selectionEnd });
      else if (!a?.closest?.('[aria-label="Checklist"]')) s.setCursor(null); // checklist rows report their own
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
  }, [liveOk, id]);
  // Put the caret back where it was after someone else's edit moved the text around it.
  useLayoutEffect(() => {
    const sel = pendingSel.current;
    const el = sel?.field === 'title' ? titleRef.current : textRef.current;
    if (!sel || !el) return;
    pendingSel.current = null;
    if (document.activeElement === el) el.setSelectionRange(Math.min(sel.start, el.value.length), Math.min(sel.end, el.value.length));
  }, [content, title]);
  const editors = Object.values(
    peers.filter((p) => p.user_id !== user?.id).reduce((acc, p) => ({ ...acc, [p.user_id]: acc[p.user_id] || p }), {}),
  );

  const toggleArchive = async () => {
    await flush();
    const was = note.archived;
    await updateNote(id, { archived: !was, pinned: was ? note.pinned : false });
    toast(was ? 'Moved back to notes' : 'Archived', { label: 'Undo', onClick: () => updateNote(id, { archived: was, pinned: note.pinned }) });
    closeNote();
  };

  const toggleLock = async (pinReady = false) => {
    const confirmedLock = lockConfirmed.current;
    if (!note.locked) {
      // Locking ends sharing (the server removes everyone and the link), so say who loses access first.
      if (!confirmedLock && (note.share_id || note.collaborator_count > 0)) {
        let names = [];
        try {
          names = ((await Api.collaborators(id)).collaborators || []).map((c) => c.display_name || c.username);
        } catch {
          /* offline: warn without names */
        }
        setLockWarning({ names, link: !!note.share_id, count: note.collaborator_count || names.length });
        return;
      }
      // The sharing warning comes first, so nobody sets up a PIN for a lock they then cancel.
      if (!pinReady && !hasPin(user)) {
        setDialog('set-pin');
        return;
      }
      if (!getDek()) {
        setDialog('unlock-to-lock');
        return;
      }
      await flush();
      const encrypted = await encryptNote({ title: latest.current.title, content: latest.current.content });
      await saveMeta({ locked: true, encrypted, title: '', content: '', ...(confirmedLock ? { share_id: null, collaborator_count: 0 } : {}) });
      setDecrypted(true);
      Object.assign(latest.current, { loaded: true, saved: true });
      lockConfirmed.current = false;
      toast('Note locked and encrypted');
    } else {
      await flush();
      await saveMeta({ locked: false, encrypted: null, title: latest.current.title, content: latest.current.content });
      toast('Lock removed');
    }
  };

  const applyTemplate = async (t) => {
    change({ title: t.title || '', content: t.content || '' });
    await flush();
    const n = await updateNote(id, { tags: t.tags || note.tags || [], color: t.color || note.color || null });
    if (n) setNote(n);
    requestAnimationFrame(() => (richEd() || textRef.current)?.focus());
  };

  const saveAsTemplate = async () => {
    await flush();
    await createNote({ is_template: true, title: title, content: latest.current.content, tags: note.tags || [], color: note.color || null });
    toast('Saved as template');
  };

  const addMedia = async (file) => {
    setDialog(null);
    if (preview) setPreview(false);
    await uploadFiles([file]);
  };

  const togglePin = async () => {
    await flush();
    const n = await updateNote(id, { pinned: !note.pinned });
    setNote(n);
  };

  const saveMeta = async (patch) => {
    await flush();
    const n = await updateNote(id, patch);
    setNote(n);
    setDialog(null);
  };

  const setShareId = async (share_id) => {
    const cur = await getNote(id);
    const n = { ...cur, share_id };
    await putNote(n);
    setNote(n);
  };

  const restoreVersion = async (v) => {
    change({ title: v.title || '', content: v.content || '' });
    await flush();
    setDialog(null);
    toast('Version restored');
  };

  const findByTitle = (t) => {
    const k = t.trim().toLowerCase();
    return (others || []).find((n) => n.id === t || (!n.encrypted && (n.title || '').trim().toLowerCase() === k));
  };
  const openWiki = async (t) => {
    await flush();
    let target = findByTitle(t);
    const isNew = !target;
    if (!target) target = await createNote({ title: t.trim() });
    const to = `/note/${target.id}${pane ? location.search : ''}`;
    motionNav.go(to, pane ? 'pane-switch' : 'forward', { state: { note: target, isNew } });
  };
  // Worked out again only when the title or the other notes change, not on every keystroke in the text.
  const encrypted = !!note?.encrypted;
  const backlinks = useMemo(() => {
    if (!others || encrypted) return [];
    const t = (title || '').trim().toLowerCase();
    return others.filter((n) => {
      if (n.id === id || n.encrypted || !n.content) return false;
      const c = lowerContent(n);
      return (t && (c.includes(`[[${t}]]`) || c.includes(`[[${t}|`))) || c.includes(`[[${id}`);
    });
  }, [others, encrypted, title, id]);
  const updateSuggest = (value, caret) => {
    const before = value.slice(0, caret);
    const m = /\[\[([^\]\n|]{0,40})$/.exec(before);
    setSuggest(m ? { query: m[1], start: caret - m[1].length } : null);
  };
  // In the rich editor the picker follows the text before the caret on its line.
  const updateSuggestRich = () => {
    const rd = richEd();
    const m = rd ? WIKI_BEFORE.exec(rd.textBefore()) : null;
    setSuggest((prev) => (m ? (prev?.rich && prev.query === m[1] ? prev : { query: m[1], rich: true }) : null));
  };
  const pickSuggestion = (t) => {
    const rd = richEd();
    if (rd && suggest?.rich) {
      rd.insertWikiLink(t, suggest.query.length + 2);
      setSuggest(null);
      return;
    }
    const el = textRef.current;
    const c = latest.current.content;
    const caret = el ? el.selectionStart : c.length;
    const next = c.slice(0, suggest.start) + t + ']]' + c.slice(caret).replace(/^\]\]/, '');
    change({ content: next });
    setSuggest(null);
    const pos = suggest.start + t.length + 2;
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  };
  const suggestions = suggest
    ? (others || [])
        .filter((n) => n.id !== id && !n.encrypted && n.title && n.title.toLowerCase().includes(suggest.query.toLowerCase()))
        .slice(0, 8)
    : [];
  const onRichKey = (e) => {
    if (suggest && suggestions.length && (e.key === 'Enter' || e.key === 'Tab')) {
      e.preventDefault();
      pickSuggestion(suggestions[0].title);
      return true;
    }
    if (suggest && e.key === 'Escape') {
      setSuggest(null);
      return true;
    }
    return false;
  };
  // What the rich editor's cards need. Kept the same between keystrokes, so pictures and players don't
  // re-render as you type.
  const wikiCb = useRef(null);
  wikiCb.current = { openWiki, findByTitle };
  const imageSizes = note?.image_sizes || null;
  const richContext = useMemo(
    () => ({
      imageSizes,
      readOnly,
      openWiki: (t) => wikiCb.current.openWiki(t),
      wikiExists: (t) => !!wikiCb.current.findByTitle(t),
      others,
    }),
    [imageSizes, readOnly, others],
  );

  const openTableEditor = () => {
    const el = textRef.current;
    const c = latest.current.content;
    const rd = richEd();
    const caret = rd ? (rd.selection()?.[0] ?? c.length) : el && document.activeElement === el ? el.selectionStart : selRef.current?.[0] ?? c.length;
    setTableEdit(findTableAt(c, caret) || { start: caret, end: caret, rows: null });
  };
  const saveTable = (md) => {
    const c = latest.current.content;
    const { start, end, rows } = tableEdit;
    const rd = richEd();
    if (rd && !rows) {
      setTableEdit(null);
      rd.insertMarkdown(md);
      return;
    }
    const pre = c.slice(0, start);
    const block = rows ? md : `${pre && !pre.endsWith('\n\n') ? (pre.endsWith('\n') ? '\n' : '\n\n') : ''}${md}\n`;
    change({ content: pre + block + c.slice(end) });
    setTableEdit(null);
  };

  // Editor keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (e.key === 'Escape' && !dialog && !menuEl && !suggest) {
        if (document.querySelector('.MuiModal-root:not(.MuiModal-hidden)')) return;
        const ae = document.activeElement;
        if (ae && (/^(INPUT|TEXTAREA)$/.test(ae.tagName) || ae.isContentEditable)) {
          ae.blur(); // first Esc leaves the text field, the next one closes the note
          return;
        }
        e.preventDefault();
        flush().then(closeNote);
      } else if (mod && k === 's') {
        e.preventDefault();
        flush().then(() => sync());
        toast('Saved');
      } else if (mod && k === 'e' && !readOnly) {
        e.preventDefault();
        // With the rich editor there is no reading view: Ctrl+E switches to the Markdown source and back.
        if (editorPref === 'rich') switchSource(!source);
        else setPreview((p) => !p);
      } else if (mod && !e.shiftKey && (k === 'b' || k === 'i') && document.activeElement === textRef.current) {
        e.preventDefault();
        if (k === 'b') insert('**', '**', 'bold');
        else insert('_', '_', 'italic');
      } else if (mod && e.shiftKey && k === 'k' && richEd()?.hasFocus()) {
        e.preventDefault();
        richEd().insertText('[[');
      } else if (mod && e.shiftKey && k === 'k' && document.activeElement === textRef.current) {
        e.preventDefault();
        insert('[[', '', '');
        const c = latest.current.content;
        const pos = textRef.current.selectionStart;
        updateSuggest(c, pos);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onToggleTask = (offset) => {
    if (readOnly) return;
    change({ content: toggleTask(latest.current.content, offset) });
  };

  // Tapping the preview switches to editing with the caret near the tapped word.
  const editAtTap = (e) => {
    if (readOnly || e.defaultPrevented) return;
    if (e.target.closest('a, button, input, img, audio, video, .mermaid, pre, table, [role="button"]')) return;
    if (window.getSelection()?.toString()) return; // the person is selecting text to copy
    let caret = null;
    let field = 'content';
    if (e.target.closest('[data-field="title"]')) field = 'title';
    const pos = document.caretPositionFromPoint?.(e.clientX, e.clientY);
    const range = !pos && document.caretRangeFromPoint?.(e.clientX, e.clientY);
    const node = pos ? pos.offsetNode : range?.startContainer;
    const offset = pos ? pos.offset : range?.startOffset;
    const text = latest.current[field] || '';
    if (node?.nodeType === 3 && node.textContent) {
      const i = text.indexOf(node.textContent);
      if (i >= 0) caret = i + (offset || 0);
    }
    caretRef.current = { field, caret: caret ?? text.length };
    setPreview(false);
  };
  useEffect(() => {
    if (preview || !caretRef.current) return;
    const { field, caret } = caretRef.current;
    caretRef.current = null;
    requestAnimationFrame(() => {
      const el = field === 'title' ? titleRef.current : textRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.setSelectionRange(caret, caret);
      selRef.current = [caret, caret];
    });
  }, [preview]);

  // Opened from Tasks: go to the task's line, put the caret there and highlight it briefly.
  // Opened from an AI app's card: /note/<id>?from=ai&line=<n> goes to the line the AI changed.
  const linkLine = /^\d+$/.test(new URLSearchParams(loc.search).get('line') || '') ? Number(new URLSearchParams(loc.search).get('line')) : null;
  const pendingLine = useRef(loc.state?.focusLine ?? linkLine);
  const [flash, setFlash] = useState(null);
  const [focusItem, setFocusItem] = useState(null);
  const checklistNow = !preview && !textMode && isChecklist(content);
  useEffect(() => {
    const line = pendingLine.current;
    if (line == null || !note || !latest.current.loaded || (note.locked && !decrypted)) return;
    if (preview) {
      if (!readOnly) setPreview(false);
      else pendingLine.current = null;
      return;
    }
    if (rich && !checklistNow && !richEditor) return; // wait for the rich editor to load
    pendingLine.current = null;
    const text = latest.current.content;
    if (checklistNow) {
      setFocusItem(itemForLine(text, line));
      return;
    }
    const lines = text.split('\n');
    if (line >= lines.length) return;
    const start = lines.slice(0, line).reduce((a, l) => a + l.length + 1, 0);
    const end = start + lines[line].length;
    setFlash({ start, end, key: Date.now() });
    if (rich) {
      requestAnimationFrame(() => {
        richRef.current?.select(end, end, { scroll: false });
        (document.querySelector('.wysiwyg .line-flash') || richRef.current?.domAt(start))?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    requestAnimationFrame(() => {
      const el = textRef.current;
      if (el) {
        el.focus({ preventScroll: true });
        el.setSelectionRange(end, end);
        selRef.current = [end, end];
      }
      document.querySelector('.line-flash')?.scrollIntoView({ block: 'center' });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note, preview, decrypted, checklistNow, richEditor]);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2800);
    return () => clearTimeout(t);
  }, [flash]);

  const doDelete = async () => {
    latest.current.deleted = true;
    clearTimeout(saveTimer.current);
    await deleteNote(id);
    toast('Moved to trash', { label: 'Undo', onClick: () => restoreNote(id) });
    closeNote();
  };

  useTransitionHold(!note && !missing);
  if (missing) {
    return (
      <Page header={<TopBar title="" back onBack={closeNote} />}>
        <Stack spacing={1} sx={{ p: 4, alignItems: 'center', textAlign: 'center', color: 'text.secondary' }}>
          <Typography variant="h6">{missing === 'offline' ? "This note isn't on this device yet" : "Can't find this note"}</Typography>
          <Typography variant="body2">
            {missing === 'offline'
              ? 'Connect to the internet and it will open once your notes sync.'
              : 'It may have been deleted, or it was shared with you and then unshared.'}
          </Typography>
          <Button onClick={() => nav('/', { replace: true })}>Go to notes</Button>
        </Stack>
      </Page>
    );
  }
  if (!note)
    return (
      <Page header={<TopBar title="" back onBack={closeNote} />}>
        <Box sx={{ maxWidth: 860, mx: 'auto', px: 2.5, pt: 3 }}>
          <Skeleton variant="text" sx={{ fontSize: 32, width: '60%' }} />
          {[90, 75, 85, 40].map((w, i) => (
            <Skeleton key={i} variant="text" sx={{ width: `${w}%` }} />
          ))}
        </Box>
      </Page>
    );

  if (note.locked && (!unlocked || !decrypted))
    return (
      <Page header={<TopBar title="" back onBack={closeNote} />}>
        {unlocked ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <CircularProgress />
          </Box>
        ) : (
          <LockGate onUnlock={() => setUnlocked(true)} />
        )}
      </Page>
    );

  const tint = noteColor(note.color, theme.palette.mode);
  // Comments are for notes other people can see.
  const canComment = !note.locked && !note.encrypted && (note.collaborator_count > 0 || (note.permission && note.permission !== 'owner') || note.comment_count > 0);
  const openComments = () => {
    // Text selected in the editor becomes the comment's quote.
    const el = textRef.current;
    const rd = richEd();
    const sel = rd ? rd.selectedText().trim() : el && el.selectionEnd > el.selectionStart ? el.value.slice(el.selectionStart, el.selectionEnd).trim() : '';
    setCommentQuote(sel ? sel.replace(/\s+/g, ' ').slice(0, 300) : null);
    setDialog('comments');
  };
  // The bottom bar on a coloured note is the note colour, a shade darker (lighter in dark mode).
  const barTint = tint && (theme.palette.mode === 'dark' ? lighten(tint, 0.07) : darken(tint, 0.06));
  // Notes that are only a checklist get Keep-style editing with real boxes.
  const checklistMode = !preview && !textMode && isChecklist(content);

  const tools = [
    { label: 'Bold', icon: <FormatBold />, run: () => (rich ? richEd()?.command('bold') : insert('**', '**', 'bold')), on: isOn('bold') },
    { label: 'Italic', icon: <FormatItalic />, run: () => (rich ? richEd()?.command('italic') : insert('_', '_', 'italic')), on: isOn('italic') },
    { label: 'Heading', icon: <Title />, run: () => linePrefix('## '), on: isOn('heading') },
    { label: 'Bulleted list', icon: <FormatListBulleted />, run: () => linePrefix('- '), on: isOn('bulletList') },
    {
      label: 'Checklist',
      on: isOn('taskList'),
      icon: <CheckBoxOutlined />,
      run: () => {
        if (!latest.current.content.trim()) {
          clFocus.current = true;
          setTextMode(false);
          change({ content: '- [ ] ' });
        } else if (textMode && isChecklist(latest.current.content)) {
          clFocus.current = true;
          setTextMode(false);
        } else linePrefix('- [ ] ');
      },
    },
    { label: 'Link', icon: <LinkIcon />, run: openLink, on: isOn('link') },
    ...(wideBar
      ? [
          { divider: true, label: 'wide' },
          { label: 'Numbered list', icon: <FormatListNumbered />, run: () => linePrefix('1. '), on: isOn('orderedList') },
          { label: 'Quote', icon: <FormatQuote />, run: () => linePrefix('> '), on: isOn('blockquote') },
          { label: 'Code', icon: <Code />, run: () => (rich ? richEd()?.command('code') : insert('`', '`', 'code')), on: isOn('code') },
          { label: 'Table', icon: <TableChartOutlined />, run: openTableEditor },
          { label: online ? 'Image' : 'Image (needs internet)', icon: <AddPhotoAlternateOutlined />, run: () => fileRef.current?.click(), disabled: !!uploading || !online },
          { label: online ? 'Attach file' : 'Attach file (needs internet)', icon: <AttachFileRounded />, run: () => attachRef.current?.click(), disabled: !!uploading || !online },
        ]
      : []),
  ];
  const insertItems = [
    { label: 'Image', icon: <AddPhotoAlternateOutlined />, run: () => fileRef.current?.click(), disabled: !!uploading || !online, hint: online ? null : 'Needs internet' },
    { label: 'File', icon: <AttachFileRounded />, run: () => attachRef.current?.click(), disabled: !!uploading || !online, hint: online ? null : 'Needs internet' },
    { label: 'Drawing', icon: <BrushOutlined />, run: () => setDialog('draw'), disabled: !online, hint: online ? null : 'Needs internet' },
    { label: 'Voice note', icon: <MicNoneOutlined />, run: () => setDialog('voice'), disabled: !online, hint: online ? null : 'Needs internet' },
    { label: 'Table', icon: <TableChartOutlined />, run: openTableEditor },
    { label: 'Link to note', icon: <Link />, run: () => insert('[[', '', '') },
    { label: 'Numbered list', icon: <FormatListNumbered />, run: () => linePrefix('1. ') },
    { label: 'Quote', icon: <FormatQuote />, run: () => linePrefix('> ') },
    { label: 'Code', icon: <Code />, run: () => (rich ? richEd()?.command('code') : insert('`', '`', 'code')) },
    ...(rich ? [{ label: 'Code block', icon: <DataObjectRounded />, run: () => richEd()?.command('codeBlock') }] : []),
  ];

  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', ...(contained ? { height: '100%' } : { minHeight: pane ? '100%' : 'var(--app-h)' }), bgcolor: tint || 'background.paper' }}>
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        alignSelf: 'stretch',
        ...(contained ? { height: '100%' } : { minHeight: pane ? '100%' : 'var(--app-h)' }),
        display: 'flex',
        flexDirection: 'column',
        bgcolor: tint || 'background.paper',
        transition: 'background-color 250ms linear',
      }}
      {...(pane ? {} : noteVtProps(id, 'page'))}
    >
      <Page
        header={
          <TopBar title="" back onBack={closeNote} bg={tint || "background.paper"}>
            {!online && (
              <Tooltip title="Offline. Changes are saved on this device and sync when you're back online.">
                <Box
                  role="status"
                  tabIndex={0}
                  onClick={() => toast("You're offline. Changes are saved on this device and will sync later.")}
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mr: 0.5, px: 1, py: 0.5, borderRadius: '16px', color: 'text.secondary', typography: 'caption', fontWeight: 500, bgcolor: alpha(theme.palette.text.primary, 0.06), cursor: 'default' }}
                >
                  <CloudOffOutlined sx={{ fontSize: 18 }} />
                  <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                    Offline
                  </Box>
                  <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                    Saved on this device
                  </Box>
                </Box>
              </Tooltip>
            )}
            {editors.length > 0 && (
              <Tooltip title={`${editors.map((e) => e.display_name).join(', ')} ${editors.length > 1 ? 'are' : 'is'} editing with you. You see each other's typing as it happens.`}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mr: 0.5, minWidth: 0 }} role="status">
                <Box
                  component="span"
                  sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, typography: 'caption', fontWeight: 600, color: 'success.main', whiteSpace: 'nowrap', minWidth: 0,
                    '&::before': { content: '""', width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main', animation: 'live-pulse 2s ease-in-out infinite', flexShrink: 0 },
                    '@keyframes live-pulse': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.35 } },
                    '@media (prefers-reduced-motion: reduce)': { '&::before': { animation: 'none' } } }}
                >
                  <Box component="span" sx={{ display: { xs: 'inline', md: 'none' } }}>Live</Box>
                  <Box component="span" sx={{ display: { xs: 'none', md: 'inline' }, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 220 }}>
                    Editing with {editors.length === 1 ? editors[0].display_name : editors.length === 2 ? `${editors[0].display_name} and ${editors[1].display_name}` : `${editors[0].display_name} and ${editors.length - 1} others`}
                  </Box>
                </Box>
                <AvatarGroup max={3} sx={{ mr: 1, '& .MuiAvatar-root': { width: 28, height: 28, fontSize: 13, borderColor: 'background.paper' } }}>
                  {editors.map((e) => (
                    <Avatar key={e.user_id} aria-label={`${e.display_name} is here`} sx={{ bgcolor: e.color || 'accent.main', color: '#fff', fontWeight: 600, fontSize: '12px !important' }}>
                      {initials(e.display_name)}
                    </Avatar>
                  ))}
                </AvatarGroup>
                </Box>
              </Tooltip>
            )}
            {canComment && (
              <Tooltip title="Comments">
                <IconButton color="inherit" aria-label={`Comments${note.comment_count ? `, ${note.comment_count}` : ''}`} onClick={openComments}>
                  <Badge badgeContent={note.comment_count || 0} max={99} sx={{ '& .MuiBadge-badge': { bgcolor: 'accent.main', color: 'accent.contrastText', fontSize: 10, height: 16, minWidth: 16, px: 0.5 } }}>
                    <ChatBubbleOutlineRounded />
                  </Badge>
                </IconButton>
              </Tooltip>
            )}
            {!readOnly && editorPref !== 'rich' && (
            <Tooltip title={preview ? 'Edit' : 'Preview'}>
              <IconButton color="inherit" onClick={() => setPreview(!preview)} aria-label={preview ? 'Edit' : 'Preview'}>
                {preview ? <EditOutlined /> : <VisibilityOutlined />}
              </IconButton>
            </Tooltip>
            )}
            <Tooltip title={note.pinned ? 'Unpin' : 'Pin'}>
              <IconButton color="inherit" onClick={togglePin} aria-label={note.pinned ? 'Unpin' : 'Pin'}>
                {note.pinned ? <PushPin sx={{ color: 'primary.main' }} /> : <PushPinOutlined />}
              </IconButton>
            </Tooltip>
            <IconButton color="inherit" onClick={(e) => setMenuEl(e.currentTarget)} aria-label="More options">
              <MoreVert />
            </IconButton>
          </TopBar>
        }
        footer={
          !preview && (
            <Paper
              className={enter('anim-rise-in')}
              square
              elevation={6}
              sx={{
                position: 'sticky',
                bottom: 0,
                pb: 'env(safe-area-inset-bottom)',
                borderTop: 1,
                borderColor: 'divider',
                borderRadius: 0,
                transition: 'background-color 250ms linear',
                ...(barTint ? { bgcolor: barTint, backgroundImage: 'none' } : {}),
              }}
            >
              {suggest && (
                <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', px: 1.5, pt: 1, maxWidth: 860, mx: 'auto' }} aria-label="Link suggestions">
                  {suggestions.map((n) => (
                    <Chip key={n.id} label={n.title} onMouseDown={(e) => e.preventDefault()} onClick={() => pickSuggestion(n.title)} color="primary" variant="outlined" />
                  ))}
                  {suggest.query.trim() && !findByTitle(suggest.query) && (
                    <Chip label={`New: ${suggest.query.trim()}`} onMouseDown={(e) => e.preventDefault()} onClick={() => pickSuggestion(suggest.query.trim())} variant="outlined" />
                  )}
                  {!suggestions.length && !suggest.query.trim() && (
                    <Typography variant="caption" color="text.secondary" sx={{ py: 0.5 }}>
                      Type a note title to link it
                    </Typography>
                  )}
                </Stack>
              )}
              <Stack direction="row" sx={{ px: 0.5, py: 0.25, maxWidth: 860, mx: 'auto', alignItems: 'center', justifyContent: { xs: 'space-between', sm: 'flex-start' } }}>
                <Tooltip title="Insert">
                  <IconButton
                    aria-label="Insert"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setInsertOpen(true)}
                    sx={
                      barTint
                        ? { bgcolor: alpha(theme.palette.text.primary, 0.1), color: 'text.primary', borderRadius: '14px', '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.14) } }
                        : { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', borderRadius: '14px', '&:hover': { bgcolor: 'primaryContainer.main' } }
                    }
                  >
                    {uploading ? <CircularProgress size={20} color="inherit" /> : <AddRounded />}
                  </IconButton>
                </Tooltip>
                {checklistMode && (
                  <Button
                    color="inherit"
                    startIcon={<NotesRounded />}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setTextMode(true)}
                    sx={{ ml: 'auto', color: 'text.secondary', fontWeight: 500 }}
                  >
                    Edit as text
                  </Button>
                )}
                {!checklistMode && tools.map((t) => t.divider ? <Divider key={t.label} orientation="vertical" flexItem sx={{ mx: 0.5, my: 1.5 }} /> : (
                  <Tooltip key={t.label} title={t.label}>
                    <span>
                      <IconButton
                        aria-label={t.label}
                        aria-pressed={rich ? !!t.on : undefined}
                        disabled={t.disabled}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={t.run}
                        sx={t.on ? { color: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.12), '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.18) } } : undefined}
                      >
                        {t.icon}
                      </IconButton>
                    </span>
                  </Tooltip>
                ))}
              </Stack>
            </Paper>
          )
        }
      >
        <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
          {/* Grouped: organise, share, history and lock, archive and trash. */}
          {[
            [
              !readOnly && ['color', 'Colour', <PaletteOutlined key="i" />],
              !readOnly && ['labels', 'Labels', <LabelOutlined key="i" />],
              !readOnly && ['reminder', note.reminder_at ? 'Edit reminder' : 'Remind me', <AlarmOutlined key="i" />],
              !note.locked && ['graph', 'Show in graph', <HubOutlined key="i" />],
              !note.is_template && ['template', 'Save as template', <DashboardCustomizeOutlined key="i" />],
            ],
            [!note.locked && ['people', 'Share', <ShareOutlined key="i" />]],
            [editorPref === 'rich' && !readOnly && !tooBig && !checklistMode && ['source', source ? 'Back to rich text' : 'Edit Markdown source', source ? <TextFieldsRounded key="i" /> : <DataObjectRounded key="i" />]],
            [
              !readOnly && !note.locked && ['history', 'Version history', <HistoryOutlined key="i" />],
              isOwner && ['lock', note.locked ? 'Remove lock' : 'Lock note', note.locked ? <LockOpenOutlined key="i" /> : <LockOutlined key="i" />],
            ],
            [
              isOwner && !note.is_template && ['archive', note.archived ? 'Unarchive' : 'Archive', note.archived ? <UnarchiveOutlined key="i" /> : <ArchiveOutlined key="i" />],
              isOwner && ['delete', 'Move to trash', <DeleteOutline key="i" />],
            ],
          ]
            .map((g) => g.filter(Boolean))
            .filter((g) => g.length)
            .flatMap((g, i) => (i ? [['divider-' + i], ...g] : g))
            .map(([key, label, icon]) => key.startsWith('divider') ? <Divider key={key} sx={{ my: '4px !important' }} /> : (
            <MenuItem
              key={key}
              onClick={async () => {
                setMenuEl(null);
                if (key === 'delete') setConfirmDelete(true);
                else if (key === 'archive') toggleArchive();
                else if (key === 'lock') {
                  lockConfirmed.current = false;
                  toggleLock();
                }
                else if (key === 'template') saveAsTemplate();
                else if (key === 'source') switchSource(!source);
                else if (key === 'graph') flush().then(() => motionNav.go(`/graph?focus=${id}`, pane ? 'fade' : 'forward'));
                else {
                  await flush();
                  setDialog(key);
                }
              }}
            >
              <ListItemIcon>{icon}</ListItemIcon>
              {label}
            </MenuItem>
          ))}
        </Menu>

        <Box sx={{ flex: 1, width: '100%', maxWidth: 860, mx: 'auto', px: 2.5, pt: 2, pb: preview ? 4 : 10 }}>
          {(note.tags?.length > 0 || note.reminder_at || note.share_id || note.is_template || !isOwner || note.locked || note.created_by_app) && (
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, mb: 1.5 }}>
              {note.is_template && <Chip size="small" variant="outlined" icon={<DashboardCustomizeOutlined />} label="Template" />}
              {note.locked && <Chip size="small" icon={<LockOutlined />} label="Locked" variant="outlined" />}
              {note.created_by_app && <Chip size="small" variant="outlined" icon={<SmartToyOutlined />} label={`Added by ${note.created_by_app}`} />}
              {!isOwner && (
                <Chip size="small" icon={<PersonAddAltOutlined />} label={`${note.owner_name || 'Shared'}${readOnly ? ' · view only' : ''}`} variant="outlined" onClick={() => setDialog('people')} />
              )}
              {(note.tags || []).map((t) => (
                <Chip key={t} size="small" variant="outlined" icon={colorOf(t, labelPrefs.colors) ? <ColorDot color={colorOf(t, labelPrefs.colors)} size={10} /> : <LabelOutlined />} label={t.split('/').join(' › ')} onClick={() => !readOnly && setDialog('labels')} sx={{ '& .MuiChip-icon': { ml: '8px' } }} />
              ))}
              {note.reminder_at && (
                <Chip
                  size="small"
                  icon={<AlarmOutlined />}
                  label={dateTime(note.reminder_at)}
                  variant="outlined"
                  onClick={() => setDialog('reminder')}
                  onDelete={() => saveMeta({ reminder_at: null })}
                />
              )}
              {note.share_id && <Chip size="small" icon={<ShareOutlined />} label="Shared" variant="outlined" onClick={() => setDialog('share')} />}
            </Stack>
          )}
          {preview ? (
            <Box key="preview" className={enter('anim-fade-in')} onClick={editAtTap} sx={{ cursor: readOnly ? 'auto' : 'text' }}>
              <Typography variant="h5" sx={{ fontWeight: 600, mb: 1 }} data-field="title">
                {title || 'Untitled'}
              </Typography>
              {content ? (
                <Markdown imageSizes={note?.image_sizes} onToggleTask={onToggleTask} onWikiLink={openWiki} wikiExists={(t) => !!findByTitle(t)}>
                  {content}
                </Markdown>
              ) : (
                <Typography color="text.secondary">Empty note. Tap here to start writing.</Typography>
              )}
            </Box>
          ) : (
            <Stack spacing={1} key="edit" className={enter('anim-fade-in')}>
              <Box sx={{ position: 'relative' }}>
              {!preview && titleCursors.map((c) => (
                <CursorLayer key={`${c.client}:t:${c.head}:${c.anchor}`} value={title} cursor={c} pt="0px" text={{ fontSize: 24, fontWeight: 600, lineHeight: 1.3, fontFamily: 'inherit', overflowWrap: 'anywhere' }} />
              ))}
              <InputBase
                inputRef={titleRef}
                placeholder="Title"
                value={title}
                inputComponent={GrowTextarea}
                onChange={(e) => change({ title: e.target.value.replace(/\n/g, ' ') })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault(); // titles are one line: Enter moves on to the note
                    (richEd() || textRef.current || document.querySelector('[aria-label="Checklist"] textarea'))?.focus();
                  }
                }}
                sx={{ fontSize: 24, fontWeight: 600, lineHeight: 1.3, p: 0, overflowWrap: 'anywhere', '& textarea': GROW_SX }}
                inputProps={{ 'aria-label': 'Title', enterKeyHint: 'next', minRows: 1 }}
              />
              </Box>
              {!title && !content && !readOnly && !note.is_template && <TemplateStarter onPick={applyTemplate} />}
              {checklistMode ? (
                <ChecklistEditor content={content} onChange={(c) => change({ content: c })} readOnly={readOnly} autoFocus={clFocus.current} focusItem={focusItem} cursors={contentCursors} onCursor={(sel) => liveRef.current?.setCursor(sel && { field: 'content', ...sel })} />
              ) : rich ? (
                <Suspense
                  fallback={
                    // Until the editor's code arrives (a moment, the first time), the note shows formatted.
                    <Box sx={{ minHeight: '40vh', pt: '1px' }}>{content ? <Markdown imageSizes={imageSizes}>{content}</Markdown> : null}</Box>
                  }
                >
                  <WysiwygEditor
                    ref={richRef}
                    value={content}
                    onChange={(md) => change({ content: md }, true)}
                    placeholder="Start writing…"
                    readOnly={readOnly}
                    autoFocus={!!loc.state?.isNew}
                    context={richContext}
                    cursors={contentCursors}
                    flash={flash}
                    onFiles={uploadFiles}
                    onKeyDown={onRichKey}
                    onCaret={updateSuggestRich}
                    onReady={setRichEditor}
                  />
                </Suspense>
              ) : (
              <MarkdownField
                ref={textRef}
                styled={mdStyling}
                placeholder="Write in Markdown…"
                value={content}
                onChange={(e) => {
                  change({ content: e.target.value });
                  updateSuggest(e.target.value, e.target.selectionStart);
                }}
                onKeyDown={(e) => {
                  if (suggest && suggestions.length && (e.key === 'Enter' || e.key === 'Tab')) {
                    e.preventDefault();
                    pickSuggestion(suggestions[0].title);
                  } else if (suggest && e.key === 'Escape') setSuggest(null);
                }}
                onSelect={(e) => {
                  selRef.current = [e.target.selectionStart, e.target.selectionEnd];
                }}
                onPaste={(e) => {
                  if (e.clipboardData?.files?.length) {
                    e.preventDefault();
                    uploadFiles(e.clipboardData.files);
                  }
                }}
                onDrop={(e) => {
                  if (e.dataTransfer?.files?.length) {
                    e.preventDefault();
                    uploadFiles(e.dataTransfer.files);
                  }
                }}
                minRows={12}
                cursors={preview ? null : contentCursors}
                flash={flash}
                autoFocus={!!loc.state?.isNew}
                inputProps={{ 'aria-label': 'Note content', spellCheck: true }}
              />
              )}
            </Stack>
          )}
          {!preview && !checklistMode && !rich && <AttachmentStrip content={content} readOnly={readOnly} onChange={(c) => change({ content: c })} />}
          <UploadProgress upload={uploading} />
          {backlinks.length > 0 && (
            <Box sx={{ mt: 4, pt: 2, borderTop: 1, borderColor: 'divider' }}>
              <Typography variant="overline" color="text.secondary">
                Linked from
              </Typography>
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, mt: 0.5 }}>
                {backlinks.map((b) => (
                  <Chip
                    key={b.id}
                    icon={<Link />}
                    variant="outlined"
                    label={b.title || 'Untitled'}
                    onClick={async () => {
                      await flush();
                      motionNav.go(`/note/${b.id}${pane ? location.search : ''}`, pane ? 'pane-switch' : 'forward', { state: { note: b } });
                    }}
                  />
                ))}
              </Stack>
            </Box>
          )}
        </Box>
      </Page>

      <InsertSheet open={insertOpen} onClose={() => setInsertOpen(false)} items={insertItems} />
      <LinkDialog
        open={!!linkEdit}
        initial={linkEdit}
        onClose={() => setLinkEdit(null)}
        onRemove={() => {
          setLinkEdit(null);
          richEd()?.command('link', null);
        }}
        onSave={(l) => {
          setLinkEdit(null);
          richEd()?.command('link', l);
        }}
      />
      <input
        ref={attachRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          uploadFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*,audio/*"
        multiple
        hidden
        onChange={(e) => {
          uploadFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <MountOnOpen open={dialog === 'labels'}>
      <LabelsDialog open={dialog === 'labels'} note={note} onClose={() => setDialog(null)} onSave={saveMeta} />
      </MountOnOpen>
      <MountOnOpen open={dialog === 'reminder'}>
      <ReminderDialog
        open={dialog === 'reminder'}
        note={note}
        onClose={() => setDialog(null)}
        onSave={(reminder_at) => saveMeta({ reminder_at, reminder_sent: false })}
      />
      </MountOnOpen>
      <MountOnOpen open={dialog === 'share' || dialog === 'people'}>
      <ShareDialog
        open={dialog === 'share' || dialog === 'people'}
        tab={dialog === 'share' ? 'share' : 'people'}
        onTab={setDialog}
        note={{ ...note, title, content }}
        onClose={() => setDialog(null)}
        onShareId={setShareId}
        onPeopleChanged={(d) => setNote((n) => ({ ...n, collaborator_count: Math.max(0, (n.collaborator_count || 0) + d) }))}
        onLeft={async () => {
          setDialog(null);
          latest.current.deleted = true;
          const { deleteNoteLocal } = await import('../db');
          await deleteNoteLocal(id);
          toast('You left the note');
          nav('/', { replace: true });
        }}
      />
      </MountOnOpen>
      <MountOnOpen open={dialog === 'color'}>
      <ColorDialog
        open={dialog === 'color'}
        value={note.color}
        colors={NOTE_COLORS}
        mode={theme.palette.mode}
        onClose={() => setDialog(null)}
        onSave={(color) => saveMeta({ color })}
      />
      </MountOnOpen>
      <Dialog open={dialog === 'unlock-to-lock'} onClose={() => setDialog(null)} fullScreen={false}>
        <LockGate
          title="Enter your PIN to lock this note"
          onUnlock={() => {
            setDialog(null);
            setUnlocked(true);
            setTimeout(() => toggleLock(true), 0);
          }}
        />
        <DialogActions>
          <Button color="inherit" onClick={() => setDialog(null)}>
            Cancel
          </Button>
        </DialogActions>
      </Dialog>
      <MountOnOpen open={dialog === 'comments' && !sideComments}>
      <CommentsPanel
        open={dialog === 'comments' && !sideComments}
        onClose={() => setDialog(null)}
        noteId={id}
        quote={commentQuote}
        onCount={(n) => setNote((x) => (x && x.comment_count !== n ? { ...x, comment_count: n } : x))}
      />
      </MountOnOpen>
      <MountOnOpen open={dialog === 'set-pin'}>
      <SetPinDialog
        open={dialog === 'set-pin'}
        onClose={() => setDialog(null)}
        onDone={() => {
          setDialog(null);
          setTimeout(() => toggleLock(true), 0);
        }}
      />
      </MountOnOpen>
      <MountOnOpen open={!!tableEdit}>
      <TableEditor open={!!tableEdit} initial={tableEdit?.rows} onClose={() => setTableEdit(null)} onSave={saveTable} />
      </MountOnOpen>
      <MountOnOpen open={dialog === 'voice'}>
      <VoiceDialog open={dialog === 'voice'} onClose={() => setDialog(null)} onSave={addMedia} />
      </MountOnOpen>
      <MountOnOpen open={dialog === 'draw'}>
      <DrawingDialog open={dialog === 'draw'} onClose={() => setDialog(null)} onSave={addMedia} />
      </MountOnOpen>
      <MountOnOpen open={dialog === 'history'}>
      <HistoryDialog open={dialog === 'history'} note={note} onClose={() => setDialog(null)} onRestore={restoreVersion} />
      </MountOnOpen>

      <Dialog open={!!lockWarning} onClose={() => setLockWarning(null)} maxWidth="xs">
        <DialogTitle>Lock this shared note?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            {(() => {
              const w = lockWarning || {};
              const who = w.names?.length ? (w.names.length > 1 ? `${w.names.slice(0, -1).join(', ')} and ${w.names.at(-1)}` : w.names[0]) : w.count ? `the ${w.count} ${w.count > 1 ? 'people' : 'person'} it's shared with` : '';
              const parts = [who, w.link && 'the public link'].filter(Boolean).join(' and ');
              return `Locking removes ${parts}. Only you will be able to open it, and its version history is cleared.`;
            })()}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLockWarning(null)} color="inherit">
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              setLockWarning(null);
              lockConfirmed.current = true;
              toggleLock();
            }}
          >
            Lock note
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <DialogTitle>Move this note to trash?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">You can restore it from Trash for 30 days.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)} color="inherit">
            Cancel
          </Button>
          <Button onClick={doDelete} variant="contained">
            Move to trash
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
      {/* On wide screens comments sit beside the note, so it stays readable and text can be quoted. */}
      {sideComments && dialog === 'comments' && (
        <CommentsPanel
          inline
          open
          onClose={() => setDialog(null)}
          noteId={id}
          quote={commentQuote}
          onCount={(n) => setNote((x) => (x && x.comment_count !== n ? { ...x, comment_count: n } : x))}
        />
      )}
    </Box>
  );
}
