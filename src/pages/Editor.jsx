import { useCallback, useEffect, useRef, useState } from 'react';
import {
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
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import { Chip, ListItemIcon, Menu, MenuItem, Skeleton } from '@mui/material';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { HistoryDialog, LabelsDialog, ReminderDialog, ShareDialog } from '../components/NoteDialogs';
import { toggleTask } from '../components/Markdown';
import { putNote } from '../db';
import TopBar from '../components/TopBar';
import Markdown from '../components/Markdown';
import { getNote } from '../db';
import { deleteNote, purgeNote, restoreNote, updateNote } from '../notes';
import { navTransition } from '../motion';
import { useTheme } from '@mui/material/styles';
import { Avatar, AvatarGroup } from '@mui/material';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import UnarchiveOutlined from '@mui/icons-material/UnarchiveOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import LockOpenOutlined from '@mui/icons-material/LockOpenOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import MicNoneOutlined from '@mui/icons-material/MicNoneOutlined';
import BrushOutlined from '@mui/icons-material/BrushOutlined';
import { createNote, NOTE_COLORS, noteColor } from '../notes';
import { ColorDialog, DrawingDialog, VoiceDialog } from '../components/MediaDialogs';
import CollaboratorsDialog from '../components/CollaboratorsDialog';
import LockGate from '../components/LockGate';
import { decryptNote, encryptNote, getDek, hasPin, isUnlocked, onLockChange } from '../lock';
import { migrateLockedNotes } from '../notes';
import { useAuth } from '../AuthContext';
import { useNotes } from '../hooks';
import { usePane } from '../components/pane';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import Link from '@mui/icons-material/Link';
import TableEditor, { findTableAt } from '../components/TableEditor';
import { Api } from '../api';
import { useShell } from '../components/shell';
import { sync } from '../sync';

export default function Editor() {
  const { id } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const { toast } = useShell();
  const initial = loc.state?.note?.id === id ? loc.state.note : null;
  const [note, setNote] = useState(initial);
  const [missing, setMissing] = useState(false);
  const [title, setTitle] = useState(initial?.title || '');
  const [content, setContent] = useState(initial?.content || '');
  const [preview, setPreview] = useState(!loc.state?.isNew && !!(initial ? initial.title || initial.content : true));
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [menuEl, setMenuEl] = useState(null);
  const [dialog, setDialog] = useState(loc.state?.openDialog || null);
  const theme = useTheme();
  const { user } = useAuth();
  const [unlocked, setUnlocked] = useState(isUnlocked());
  const [editors, setEditors] = useState([]);
  const textRef = useRef(null);
  const selRef = useRef(null);
  const fileRef = useRef(null);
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
  const pane = usePane();
  const [suggest, setSuggest] = useState(null); // { query, start } while typing [[...
  const [tableEdit, setTableEdit] = useState(null);

  useEffect(() => onLockChange(() => setUnlocked(isUnlocked())), []);

  useEffect(() => {
    getNote(id).then((n) => {
      if (!n || n.deleted) {
        setMissing(true);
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
      latest.current = { title: n.title || '', content: n.content || '', loaded: true, deleted: false, saved: true, base: n.updated_at };
    });
  }, [id]);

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
      setPreview(true);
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

  const change = (patch) => {
    if (patch.title !== undefined) setTitle(patch.title);
    if (patch.content !== undefined) setContent(patch.content);
    Object.assign(latest.current, patch, { saved: false });
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 500);
  };

  const insert = (before, after = '', placeholder = '') => {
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
    const images = [...files].filter((f) => f.type.startsWith('image/') || f.type.startsWith('audio/'));
    if (!images.length) return;
    if (!navigator.onLine) {
      toast('Adding images and recordings needs an internet connection');
      return;
    }
    setUploading(true);
    try {
      for (const f of images) {
        const res = await Api.upload(f);
        const alt = f.name.replace(/\.[^.]+$/, '') || 'image';
        insert(f.type.startsWith('audio/') ? `\n![🎤 ${alt}](${res.url})\n` : `\n![${alt}](${res.url})\n`);
      }
    } catch (e) {
      toast(`Upload failed: ${e.message}`);
    } finally {
      setUploading(false);
    }
  };

  const readOnly = note?.permission === 'view';
  const isOwner = !note?.permission || note.permission === 'owner';
  const shared = !!note && (note.collaborator_count > 0 || !isOwner);

  // Live editing: send our edits quickly, poll for others' edits and presence.
  useEffect(() => {
    if (!shared) return;
    let alive = true;
    const tick = async () => {
      if (!navigator.onLine || document.visibilityState !== 'visible') return;
      try {
        if (!latest.current.saved) await flush();
        await sync();
        const r = await Api.presence(id);
        if (!alive) return;
        setEditors((r.editors || []).filter((e) => e.user_id !== user?.id));
        const remote = r.note;
        const l = latest.current;
        if (remote && l.saved && !l.deleted && remote.updated_at && (!l.base || remote.updated_at > l.base)) {
          const local = await getNote(id);
          if (local?.dirty) return;
          await putNote({ ...local, ...remote, dirty: false });
          setNote((n) => ({ ...n, ...remote }));
          setTitle(remote.title || '');
          setContent(remote.content || '');
          Object.assign(l, { title: remote.title || '', content: remote.content || '', base: remote.updated_at });
        }
      } catch {
        /* offline or not shared any more */
      }
    };
    tick();
    const iv = setInterval(tick, 3000);
    return () => {
      alive = false;
      clearInterval(iv);
      Api.leavePresence(id).catch(() => {});
    };
  }, [shared, id, flush, user?.id]);

  const toggleArchive = async () => {
    await flush();
    const was = note.archived;
    await updateNote(id, { archived: !was, pinned: was ? note.pinned : false });
    toast(was ? 'Moved back to notes' : 'Archived', { label: 'Undo', onClick: () => updateNote(id, { archived: was, pinned: note.pinned }) });
    if (pane) nav(`/${location.search}`);
    else navTransition('close', () => (history.state?.idx > 0 ? nav(-1) : nav('/', { replace: true })));
  };

  const toggleLock = async () => {
    if (!note.locked) {
      if (!hasPin(user)) {
        toast('Set a PIN in Settings first', { label: 'Settings', onClick: () => nav('/settings') });
        return;
      }
      if (note.share_id || note.collaborator_count > 0) {
        toast('Stop sharing this note before locking it');
        return;
      }
      if (!getDek()) {
        setDialog('unlock-to-lock');
        return;
      }
      await flush();
      const encrypted = await encryptNote({ title: latest.current.title, content: latest.current.content });
      await saveMeta({ locked: true, encrypted, title: '', content: '' });
      setDecrypted(true);
      Object.assign(latest.current, { loaded: true, saved: true });
      toast('Note locked and encrypted');
    } else {
      await flush();
      await saveMeta({ locked: false, encrypted: null, title: latest.current.title, content: latest.current.content });
      toast('Lock removed');
    }
  };

  const saveAsTemplate = async () => {
    await flush();
    await createNote({ is_template: true, title: title, content, tags: note.tags || [], color: note.color || null });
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
    if (pane) nav(to, { state: { note: target, isNew } });
    else navTransition('forward', () => nav(to, { state: { note: target, isNew } }));
  };
  const backlinks = (() => {
    if (!others || note?.encrypted) return [];
    const t = (title || '').trim().toLowerCase();
    return others.filter((n) => {
      if (n.id === id || n.encrypted || !n.content) return false;
      const c = n.content.toLowerCase();
      return (t && (c.includes(`[[${t}]]`) || c.includes(`[[${t}|`))) || c.includes(`[[${id}`);
    });
  })();
  const updateSuggest = (value, caret) => {
    const before = value.slice(0, caret);
    const m = /\[\[([^\]\n|]{0,40})$/.exec(before);
    setSuggest(m ? { query: m[1], start: caret - m[1].length } : null);
  };
  const pickSuggestion = (t) => {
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

  const openTableEditor = () => {
    const el = textRef.current;
    const c = latest.current.content;
    const caret = el && document.activeElement === el ? el.selectionStart : selRef.current?.[0] ?? c.length;
    setTableEdit(findTableAt(c, caret) || { start: caret, end: caret, rows: null });
  };
  const saveTable = (md) => {
    const c = latest.current.content;
    const { start, end, rows } = tableEdit;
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
        if (document.querySelector('.MuiDialog-root')) return;
        const ae = document.activeElement;
        if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) {
          ae.blur(); // first Esc leaves the text field, the next one closes the note
          return;
        }
        e.preventDefault();
        flush().then(() => (pane ? nav(`/${location.search}`) : navTransition('close', () => (history.state?.idx > 0 ? nav(-1) : nav('/', { replace: true })))));
      } else if (mod && k === 's') {
        e.preventDefault();
        flush().then(() => sync());
        toast('Saved');
      } else if (mod && k === 'e' && !readOnly) {
        e.preventDefault();
        setPreview((p) => !p);
      } else if (mod && !e.shiftKey && (k === 'b' || k === 'i') && document.activeElement === textRef.current) {
        e.preventDefault();
        if (k === 'b') insert('**', '**', 'bold');
        else insert('_', '_', 'italic');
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

  const doDelete = async () => {
    latest.current.deleted = true;
    clearTimeout(saveTimer.current);
    await deleteNote(id);
    toast('Moved to trash', { label: 'Undo', onClick: () => restoreNote(id) });
    if (pane) nav(`/${location.search}`);
    else navTransition('close', () => (history.state?.idx > 0 ? nav(-1) : nav('/', { replace: true })));
  };

  if (missing) {
    return (
      <>
        <TopBar title="" back />
        <Typography sx={{ p: 4 }} align="center" color="text.secondary">
          This note no longer exists.
        </Typography>
      </>
    );
  }
  if (!note)
    return (
      <>
        <TopBar title="" back />
        <Box sx={{ maxWidth: 860, mx: 'auto', px: 2.5, pt: 3 }}>
          <Skeleton variant="text" sx={{ fontSize: 32, width: '60%' }} />
          {[90, 75, 85, 40].map((w, i) => (
            <Skeleton key={i} variant="text" sx={{ width: `${w}%` }} />
          ))}
        </Box>
      </>
    );

  if (note.locked && (!unlocked || !decrypted))
    return (
      <>
        <TopBar title="" back />
        {unlocked ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <CircularProgress />
          </Box>
        ) : (
          <LockGate onUnlock={() => setUnlocked(true)} />
        )}
      </>
    );

  const tint = noteColor(note.color, theme.palette.mode);

  const tools = [
    { label: 'Bold', icon: <FormatBold />, run: () => insert('**', '**', 'bold') },
    { label: 'Italic', icon: <FormatItalic />, run: () => insert('_', '_', 'italic') },
    { label: 'Heading', icon: <Title />, run: () => linePrefix('## ') },
    { label: 'Bulleted list', icon: <FormatListBulleted />, run: () => linePrefix('- ') },
    { label: 'Numbered list', icon: <FormatListNumbered />, run: () => linePrefix('1. ') },
    { label: 'Checklist', icon: <CheckBoxOutlined />, run: () => linePrefix('- [ ] ') },
    { label: 'Quote', icon: <FormatQuote />, run: () => linePrefix('> ') },
    { label: 'Code', icon: <Code />, run: () => insert('`', '`', 'code') },
    { label: 'Link', icon: <LinkIcon />, run: () => insert('[', '](https://)', 'link text') },
    {
      label: 'Insert image',
      icon: uploading ? <CircularProgress size={20} /> : <AddPhotoAlternateOutlined />,
      run: () => fileRef.current?.click(),
    },
    { label: 'Link to note', icon: <Link />, run: () => insert('[[', '', '') },
    { label: 'Table', icon: <TableChartOutlined />, run: openTableEditor },
    { label: 'Voice note', icon: <MicNoneOutlined />, run: () => setDialog('voice') },
    { label: 'Drawing', icon: <BrushOutlined />, run: () => setDialog('draw') },
  ];

  return (
    <Box
      sx={{
        minHeight: pane ? '100%' : '100dvh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: tint || 'background.paper',
        transition: 'background-color 250ms linear',
        ...(pane ? {} : { viewTransitionName: `note-${id}`, viewTransitionClass: 'note' }),
      }}
    >
      <TopBar title="" back>
        {editors.length > 0 && (
          <Tooltip title={`${editors.map((e) => e.display_name).join(', ')} ${editors.length > 1 ? 'are' : 'is'} here`}>
            <AvatarGroup max={3} sx={{ mr: 1, '& .MuiAvatar-root': { width: 28, height: 28, fontSize: 13, borderColor: 'grey.800' } }}>
              {editors.map((e) => (
                <Avatar key={e.user_id} sx={{ bgcolor: 'primary.main', color: 'primary.contrastText' }}>
                  {(e.display_name || '?')[0].toUpperCase()}
                </Avatar>
              ))}
            </AvatarGroup>
          </Tooltip>
        )}
        {!readOnly && (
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
      <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
        {[
          !note.locked && ['people', isOwner ? 'Share with people' : 'People', <PersonAddAltOutlined key="i" />],
          !readOnly && ['color', 'Colour', <PaletteOutlined key="i" />],
          !readOnly && ['labels', 'Folder and labels', <LabelOutlined key="i" />],
          !readOnly && ['reminder', note.reminder_at ? 'Edit reminder' : 'Remind me', <AlarmOutlined key="i" />],
          !note.locked && ['share', 'Share link or text', <ShareOutlined key="i" />],
          !readOnly && !note.locked && ['history', 'Version history', <HistoryOutlined key="i" />],
          !readOnly && ['lock', note.locked ? 'Remove lock' : 'Lock note', note.locked ? <LockOpenOutlined key="i" /> : <LockOutlined key="i" />],
          !note.is_template && ['template', 'Save as template', <DashboardCustomizeOutlined key="i" />],
          !readOnly && !note.is_template && ['archive', note.archived ? 'Unarchive' : 'Archive', note.archived ? <UnarchiveOutlined key="i" /> : <ArchiveOutlined key="i" />],
          isOwner && ['delete', 'Move to trash', <DeleteOutline key="i" />],
        ]
          .filter(Boolean)
          .map(([key, label, icon]) => (
          <MenuItem
            key={key}
            onClick={async () => {
              setMenuEl(null);
              if (key === 'delete') setConfirmDelete(true);
              else if (key === 'archive') toggleArchive();
              else if (key === 'lock') toggleLock();
              else if (key === 'template') saveAsTemplate();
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
        {(note.folder || note.tags?.length > 0 || note.reminder_at || note.share_id || note.is_template || !isOwner || note.locked) && (
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, mb: 1.5 }}>
            {note.is_template && <Chip size="small" color="primary" icon={<DashboardCustomizeOutlined />} label="Template" />}
            {note.locked && <Chip size="small" icon={<LockOutlined />} label="Locked" variant="outlined" />}
            {!isOwner && (
              <Chip size="small" icon={<PersonAddAltOutlined />} label={`${note.owner_name || 'Shared'}${readOnly ? ' · view only' : ''}`} variant="outlined" onClick={() => setDialog('people')} />
            )}
            {note.folder && <Chip size="small" icon={<FolderOutlined />} label={note.folder} onClick={() => setDialog('labels')} />}
            {(note.tags || []).map((t) => (
              <Chip key={t} size="small" icon={<LabelOutlined />} label={t} onClick={() => setDialog('labels')} />
            ))}
            {note.reminder_at && (
              <Chip
                size="small"
                icon={<AlarmOutlined />}
                label={new Date(note.reminder_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                color={new Date(note.reminder_at) < new Date() ? 'default' : 'primary'}
                variant="outlined"
                onClick={() => setDialog('reminder')}
                onDelete={() => saveMeta({ reminder_at: null })}
              />
            )}
            {note.share_id && <Chip size="small" icon={<ShareOutlined />} label="Shared" variant="outlined" onClick={() => setDialog('share')} />}
          </Stack>
        )}
        {preview ? (
          <Box key="preview" className="anim-fade-in" onDoubleClick={() => !readOnly && setPreview(false)}>
            <Typography variant="h5" sx={{ fontWeight: 600, mb: 1 }}>
              {title || 'Untitled'}
            </Typography>
            {content ? (
              <Markdown onToggleTask={onToggleTask} onWikiLink={openWiki} wikiExists={(t) => !!findByTitle(t)}>
                {content}
              </Markdown>
            ) : (
              <Typography color="text.secondary">Empty note. Tap the pencil to start writing.</Typography>
            )}
          </Box>
        ) : (
          <Stack spacing={1} key="edit" className="anim-fade-in">
            <InputBase
              placeholder="Title"
              value={title}
              onChange={(e) => change({ title: e.target.value })}
              sx={{ fontSize: 24, fontWeight: 600 }}
              inputProps={{ 'aria-label': 'Title' }}
            />
            <InputBase
              inputRef={textRef}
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
              multiline
              minRows={12}
              autoFocus={!!loc.state?.isNew}
              sx={{ fontSize: 16, lineHeight: 1.6, alignItems: 'flex-start', fontFamily: 'inherit' }}
              inputProps={{ 'aria-label': 'Note content', spellCheck: true }}
            />
          </Stack>
        )}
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
                  label={b.title || 'Untitled'}
                  onClick={async () => {
                    await flush();
                    navTransition('forward', () => nav(`/note/${b.id}`, { state: { note: b } }));
                  }}
                />
              ))}
            </Stack>
          </Box>
        )}
      </Box>

      {!preview && (
        <Paper
          className="anim-rise-in"
          square
          elevation={6}
          sx={{
            position: 'sticky',
            bottom: 0,
            pb: 'env(safe-area-inset-bottom)',
            borderTop: 1,
            borderColor: 'divider',
            borderRadius: 0,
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
          <Stack direction="row" sx={{ overflowX: 'auto', px: 1, py: 0.5, maxWidth: 860, mx: 'auto' }}>
            {tools.map((t) => (
              <Tooltip key={t.label} title={t.label}>
                <span>
                  <IconButton
                    aria-label={t.label}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={t.run}
                    disabled={t.label === 'Insert image' && uploading}
                  >
                    {t.icon}
                  </IconButton>
                </span>
              </Tooltip>
            ))}
          </Stack>
        </Paper>
      )}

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

      <LabelsDialog open={dialog === 'labels'} note={note} onClose={() => setDialog(null)} onSave={saveMeta} />
      <ReminderDialog
        open={dialog === 'reminder'}
        note={note}
        onClose={() => setDialog(null)}
        onSave={(reminder_at) => saveMeta({ reminder_at, reminder_sent: false })}
      />
      <ShareDialog open={dialog === 'share'} note={{ ...note, title, content }} onClose={() => setDialog(null)} onShareId={setShareId} />
      <ColorDialog
        open={dialog === 'color'}
        value={note.color}
        colors={NOTE_COLORS}
        mode={theme.palette.mode}
        onClose={() => setDialog(null)}
        onSave={(color) => saveMeta({ color })}
      />
      <CollaboratorsDialog
        open={dialog === 'people'}
        note={note}
        onClose={() => setDialog(null)}
        onChanged={(d) => setNote((n) => ({ ...n, collaborator_count: Math.max(0, (n.collaborator_count || 0) + d) }))}
        onLeft={async () => {
          setDialog(null);
          latest.current.deleted = true;
          const { deleteNoteLocal } = await import('../db');
          await deleteNoteLocal(id);
          toast('You left the note');
          nav('/', { replace: true });
        }}
      />
      <Dialog open={dialog === 'unlock-to-lock'} onClose={() => setDialog(null)} fullScreen={false}>
        <LockGate
          title="Enter your PIN to lock this note"
          onUnlock={() => {
            setDialog(null);
            setUnlocked(true);
            setTimeout(toggleLock, 0);
          }}
        />
        <DialogActions>
          <Button color="inherit" onClick={() => setDialog(null)}>
            Cancel
          </Button>
        </DialogActions>
      </Dialog>
      <TableEditor open={!!tableEdit} initial={tableEdit?.rows} onClose={() => setTableEdit(null)} onSave={saveTable} />
      <VoiceDialog open={dialog === 'voice'} onClose={() => setDialog(null)} onSave={addMedia} />
      <DrawingDialog open={dialog === 'draw'} onClose={() => setDialog(null)} onSave={addMedia} />
      <HistoryDialog open={dialog === 'history'} note={note} onClose={() => setDialog(null)} onRestore={restoreVersion} />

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
  );
}
