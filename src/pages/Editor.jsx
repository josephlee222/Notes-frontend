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
  const [dialog, setDialog] = useState(null);
  const textRef = useRef(null);
  const fileRef = useRef(null);
  const latest = useRef(
    initial
      ? { title: initial.title || '', content: initial.content || '', loaded: true, deleted: false, saved: true }
      : { title: '', content: '', loaded: false, deleted: false },
  );
  const saveTimer = useRef(null);

  useEffect(() => {
    getNote(id).then((n) => {
      if (!n || n.deleted) {
        setMissing(true);
        return;
      }
      setNote(n);
      if (latest.current.loaded && !latest.current.saved) return; // user already typing; keep their text
      setTitle(n.title || '');
      setContent(n.content || '');
      if (!n.title && !n.content) setPreview(false);
      latest.current = { title: n.title || '', content: n.content || '', loaded: true, deleted: false, saved: true };
    });
  }, [id]);

  const flush = useCallback(async () => {
    clearTimeout(saveTimer.current);
    const l = latest.current;
    if (!l.loaded || l.deleted || l.saved) return;
    l.saved = true;
    await updateNote(id, { title: l.title, content: l.content });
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
    const start = el ? el.selectionStart : content.length;
    const end = el ? el.selectionEnd : content.length;
    const sel = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + sel + after + content.slice(end);
    change({ content: next });
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + sel.length);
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
    const images = [...files].filter((f) => f.type.startsWith('image/'));
    if (!images.length) return;
    if (!navigator.onLine) {
      toast('Image uploads need an internet connection');
      return;
    }
    setUploading(true);
    try {
      for (const f of images) {
        const res = await Api.upload(f);
        const alt = f.name.replace(/\.[^.]+$/, '') || 'image';
        insert(`\n![${alt}](${res.url})\n`);
      }
    } catch (e) {
      toast(`Upload failed: ${e.message}`);
    } finally {
      setUploading(false);
    }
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

  const onToggleTask = (offset) => {
    change({ content: toggleTask(latest.current.content, offset) });
  };

  const doDelete = async () => {
    latest.current.deleted = true;
    clearTimeout(saveTimer.current);
    await deleteNote(id);
    toast('Moved to trash', { label: 'Undo', onClick: () => restoreNote(id) });
    navTransition('close', () => (history.state?.idx > 0 ? nav(-1) : nav('/', { replace: true })));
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
  ];

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.paper',
        viewTransitionName: `note-${id}`,
        viewTransitionClass: 'note',
      }}
    >
      <TopBar title="" back>
        <Tooltip title={preview ? 'Edit' : 'Preview'}>
          <IconButton color="inherit" onClick={() => setPreview(!preview)} aria-label={preview ? 'Edit' : 'Preview'}>
            {preview ? <EditOutlined /> : <VisibilityOutlined />}
          </IconButton>
        </Tooltip>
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
          ['labels', 'Folder and labels', <LabelOutlined key="i" />],
          ['reminder', note.reminder_at ? 'Edit reminder' : 'Remind me', <AlarmOutlined key="i" />],
          ['share', 'Share', <ShareOutlined key="i" />],
          ['history', 'Version history', <HistoryOutlined key="i" />],
          ['delete', 'Move to trash', <DeleteOutline key="i" />],
        ].map(([key, label, icon]) => (
          <MenuItem
            key={key}
            onClick={async () => {
              setMenuEl(null);
              if (key === 'delete') setConfirmDelete(true);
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
        {(note.folder || note.tags?.length > 0 || note.reminder_at || note.share_id) && (
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, mb: 1.5 }}>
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
          <Box key="preview" className="anim-fade-in" onDoubleClick={() => setPreview(false)}>
            <Typography variant="h5" sx={{ fontWeight: 600, mb: 1 }}>
              {title || 'Untitled'}
            </Typography>
            {content ? (
              <Markdown onToggleTask={onToggleTask}>{content}</Markdown>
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
              onChange={(e) => change({ content: e.target.value })}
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
        accept="image/*"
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
