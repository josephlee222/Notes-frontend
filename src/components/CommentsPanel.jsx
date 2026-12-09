// Comments on a shared note: read, add, edit, resolve and delete without changing the note text.
import { colorFor, initials } from '../people';
import { useEffect, useRef, useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Collapse, Drawer, IconButton, InputBase, ListItemIcon, Menu, MenuItem, Stack, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import Close from '@mui/icons-material/Close';
import SendRounded from '@mui/icons-material/SendRounded';
import MoreVert from '@mui/icons-material/MoreVert';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutlined';
import ReplayRounded from '@mui/icons-material/ReplayRounded';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import FormatQuoteRounded from '@mui/icons-material/FormatQuoteRounded';
import { Api } from '../api';
import { useOnline } from '../hooks';
import { useShell } from './shell';
import { useBackToClose } from '../backstack';
import { dateTime, dateOnly } from '../format';
import { chevronTransition } from '../motion';

const POLL_MS = 10000;

const quoteOf = (anchor) => {
  if (!anchor) return null;
  try {
    return JSON.parse(anchor).quote || null;
  } catch {
    return null;
  }
};

// Each person gets their own avatar colour, picked from their id so it's the same everywhere.
const PEOPLE = {
  light: [['#d7e3ff', '#0b3d91'], ['#ffdad6', '#8c1d18'], ['#c4eed0', '#0f5223'], ['#f3daff', '#5b1a7a'], ['#ffdcc2', '#7a3a00'], ['#cdeeed', '#0b4f4c']],
  dark: [['#2d4a7a', '#d7e3ff'], ['#6e2a24', '#ffdad6'], ['#24543a', '#c4eed0'], ['#55306a', '#f3daff'], ['#6b3f1d', '#ffdcc2'], ['#1f5150', '#cdeeed']],
};
export function personColor(key, mode) {
  const s = String(key ?? '');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  const [bg, fg] = PEOPLE[mode === 'dark' ? 'dark' : 'light'][h % 6];
  return { bgcolor: bg, color: fg };
}

function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = new Date(iso);
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  if (s < 86400 * 7) return d.toLocaleDateString([], { weekday: 'long' });
  return dateOnly(iso);
}

function Comment({ c, onEdit, onResolve, onDelete }) {
  const theme = useTheme();
  const [menuEl, setMenuEl] = useState(null);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(c.body);
  const name = c.display_name || `@${c.username}`;
  const quote = quoteOf(c.anchor);
  const hasMenu = c.can_edit || c.can_resolve || c.can_delete;
  return (
    <Box component="li" sx={{ listStyle: 'none', display: 'flex', gap: 1.5, py: 1.5, opacity: c.resolved ? 0.75 : 1 }}>
      <Avatar sx={{ width: 32, height: 32, fontSize: 13, fontWeight: 600, ...(c.mine ? { bgcolor: 'accent.main', color: 'accent.contrastText' } : c.user_id != null ? { bgcolor: colorFor(c.user_id), color: '#fff' } : personColor(c.username, theme.palette.mode)) }}>
        {initials(c.display_name || c.username)}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap sx={{ minWidth: 0 }}>
            {c.mine ? 'You' : name}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }} title={dateTime(c.created_at)}>
            {timeAgo(c.created_at)}
          </Typography>
          {c.resolved && <Chip size="small" label="Resolved" icon={<CheckCircleOutline />} sx={{ height: 20, '& .MuiChip-label': { px: 0.75, fontSize: 11 } }} />}
        </Stack>
        {quote && (
          <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5, pl: 1, borderLeft: 3, borderColor: 'primary.main', color: 'text.secondary' }}>
            <Typography variant="body2" sx={{ fontStyle: 'italic', overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              {quote}
            </Typography>
          </Box>
        )}
        {editing ? (
          <Box sx={{ mt: 0.5 }}>
            <InputBase
              autoFocus
              multiline
              maxRows={8}
              fullWidth
              value={text}
              onChange={(e) => setText(e.target.value)}
              sx={{ px: 1.5, py: 1, borderRadius: '12px', bgcolor: alpha(theme.palette.text.primary, 0.06), fontSize: 15 }}
              inputProps={{ 'aria-label': 'Edit comment', maxLength: 5000 }}
            />
            <Stack direction="row" sx={{ justifyContent: 'flex-end', gap: 1, mt: 0.5 }}>
              <Button color="inherit" size="small" onClick={() => (setEditing(false), setText(c.body))}>
                Cancel
              </Button>
              <Button size="small" variant="contained" disabled={!text.trim()} onClick={async () => (await onEdit(c, text.trim())) && setEditing(false)}>
                Save
              </Button>
            </Stack>
          </Box>
        ) : (
          <Typography variant="body2" sx={{ mt: 0.25, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 15, lineHeight: 1.5 }}>
            {c.body}
          </Typography>
        )}
      </Box>
      {hasMenu && !editing && (
        <IconButton size="small" aria-label="Comment options" onClick={(e) => setMenuEl(e.currentTarget)} sx={{ alignSelf: 'flex-start', mt: -0.5 }}>
          <MoreVert fontSize="small" />
        </IconButton>
      )}
      <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
        {c.can_resolve && (
          <MenuItem onClick={() => (setMenuEl(null), onResolve(c, !c.resolved))}>
            <ListItemIcon>{c.resolved ? <ReplayRounded /> : <CheckCircleOutline />}</ListItemIcon>
            {c.resolved ? 'Reopen' : 'Resolve'}
          </MenuItem>
        )}
        {c.can_edit && (
          <MenuItem onClick={() => (setMenuEl(null), setEditing(true))}>
            <ListItemIcon>
              <EditOutlined />
            </ListItemIcon>
            Edit
          </MenuItem>
        )}
        {c.can_delete && (
          <MenuItem onClick={() => (setMenuEl(null), onDelete(c))}>
            <ListItemIcon>
              <DeleteOutline />
            </ListItemIcon>
            Delete
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
}

export default function CommentsPanel({ open, onClose, noteId, quote: initialQuote, onCount, inline = false }) {
  const theme = useTheme();
  const online = useOnline();
  const { toast } = useShell();
  const phone = useMediaQuery('(max-width:599px)');
  const [comments, setComments] = useState(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [quote, setQuote] = useState(null);
  const [sending, setSending] = useState(false);
  const [showResolved, setShowResolved] = useState(false);
  const listRef = useRef(null);
  // The side panel isn't a modal, so it registers with the back gesture itself.
  useBackToClose(inline && open, onClose);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) setQuote(initialQuote || null);
  }, [open, initialQuote]);

  // Load, then refresh while the panel is open (comments from others arrive within seconds).
  useEffect(() => {
    if (!open) return;
    let alive = true;
    let since = null; // after the first full load, fetch only changes (deletions come as tombstones)
    const load = () =>
      navigator.onLine &&
      Api.comments(noteId, since)
        .then((r) => {
          if (!alive) return;
          const incoming = r.comments || [];
          const full = !since;
          since = r.server_time || null;
          setComments((list) => {
            let next = full ? [] : [...(list || [])];
            for (const c of incoming) {
              next = next.filter((x) => x.id !== c.id);
              if (!c.deleted) next.push(c);
            }
            next.sort((a, b) => a.created_at.localeCompare(b.created_at));
            onCount?.(next.length);
            return next;
          });
          setError('');
        })
        .catch((e) => alive && setError(e.status === 409 ? 'Locked notes cannot have comments.' : e.status === 0 ? '' : e.message));
    load();
    const t = setInterval(() => document.visibilityState === 'visible' && load(), POLL_MS);
    window.addEventListener('online', load);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener('online', load);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, noteId]);

  const replace = (c) => setComments((list) => (list || []).map((x) => (x.id === c.id ? c : x)));
  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const c = await Api.addComment(noteId, body, quote ? JSON.stringify({ quote: quote.slice(0, 400) }) : null);
      setComments((list) => {
        const next = [...(list || []), c];
        onCount?.(next.length);
        return next;
      });
      setText('');
      setQuote(null);
      requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }));
    } catch (e) {
      toast(e.message || 'Could not post the comment');
    } finally {
      setSending(false);
    }
  };
  const edit = async (c, body) => {
    try {
      replace(await Api.updateComment(noteId, c.id, { body }));
      return true;
    } catch (e) {
      toast(e.message);
      return false;
    }
  };
  const resolve = async (c, resolved) => {
    try {
      replace(await Api.updateComment(noteId, c.id, { resolved }));
      toast(resolved ? 'Comment resolved' : 'Comment reopened');
    } catch (e) {
      toast(e.message);
    }
  };
  const remove = async (c) => {
    try {
      await Api.deleteComment(noteId, c.id);
      setComments((list) => {
        const next = (list || []).filter((x) => x.id !== c.id);
        onCount?.(next.length);
        return next;
      });
      toast('Comment deleted');
    } catch (e) {
      toast(e.message);
    }
  };

  const open_ = (comments || []).filter((c) => !c.resolved);
  const resolved = (comments || []).filter((c) => c.resolved);
  const item = (c) => <Comment key={c.id} c={c} onEdit={edit} onResolve={resolve} onDelete={remove} />;

  const content = (
    <>
      {phone && <Box sx={{ width: 32, height: 4, borderRadius: '2px', bgcolor: 'text.disabled', mx: 'auto', mt: 1.5, opacity: 0.6 }} />}
      <Stack direction="row" sx={{ alignItems: 'center', px: 2.5, pt: phone ? 1 : 'calc(12px + env(safe-area-inset-top))', pb: 1 }}>
        <Typography variant="h6" sx={{ flex: 1 }}>
          Comments{comments?.length ? ` (${comments.length})` : ''}
        </Typography>
        <IconButton aria-label="Close comments" onClick={onClose} edge="end">
          <Close />
        </IconButton>
      </Stack>
      <Box ref={listRef} sx={{ flex: 1, overflowY: 'auto', px: 2.5 }}>
        {error && <Alert severity="info" sx={{ mb: 1 }}>{error}</Alert>}
        {!comments && !error && (online ? <CircularProgress size={24} sx={{ display: 'block', mx: 'auto', mt: 4 }} /> : <Typography color="text.secondary" sx={{ mt: 2 }}>Connect to the internet to see comments.</Typography>)}
        {comments && !comments.length && (
          <Stack sx={{ alignItems: 'center', textAlign: 'center', color: 'text.secondary', mt: 5, gap: 1 }}>
            <ChatBubbleOutlineRounded sx={{ fontSize: 48, color: 'primary.main' }} />
            <Typography>No comments yet. Comments let people discuss this note without changing it.</Typography>
          </Stack>
        )}
        <Box component="ul" sx={{ m: 0, p: 0 }}>
          {open_.map(item)}
        </Box>
        {resolved.length > 0 && (
          <>
            <Button color="inherit" onClick={() => setShowResolved(!showResolved)} startIcon={<ExpandMore sx={{ transform: showResolved ? 'none' : 'rotate(-90deg)', transition: chevronTransition }} />} sx={{ color: 'text.secondary', my: 1, ml: -1 }} aria-expanded={showResolved}>
              {resolved.length} resolved
            </Button>
            <Collapse in={showResolved}>
              <Box component="ul" sx={{ m: 0, p: 0 }}>
                {resolved.map(item)}
              </Box>
            </Collapse>
          </>
        )}
      </Box>
      <Box sx={{ borderTop: 1, borderColor: 'divider', px: 1.5, pt: 1, pb: 'calc(8px + env(safe-area-inset-bottom))' }}>
        {quote && (
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1, pl: 1 }}>
            <FormatQuoteRounded fontSize="small" sx={{ color: 'primary.main' }} />
            <Typography variant="body2" color="text.secondary" noWrap sx={{ flex: 1, fontStyle: 'italic' }}>
              {quote}
            </Typography>
            <IconButton size="small" aria-label="Remove quote" onClick={() => setQuote(null)}>
              <Close fontSize="small" />
            </IconButton>
          </Stack>
        )}
        <Stack direction="row" sx={{ alignItems: 'flex-end', gap: 1 }}>
          <InputBase
            inputRef={inputRef}
            multiline
            maxRows={5}
            fullWidth
            value={text}
            disabled={!online || !!error}
            placeholder={online ? 'Add a comment' : "You're offline"}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                send();
              }
            }}
            inputProps={{ 'aria-label': 'Add a comment', maxLength: 5000, enterKeyHint: 'enter' }}
            sx={{ px: 2, py: 1.25, borderRadius: '24px', bgcolor: alpha(theme.palette.text.primary, 0.06), fontSize: 16 }}
          />
          <Tooltip title="Send">
            <span>
              <IconButton aria-label="Send comment" onClick={send} disabled={!text.trim() || sending || !online} sx={{ bgcolor: text.trim() ? 'accent.main' : 'transparent', color: text.trim() ? 'accent.contrastText' : undefined, '&:hover': { bgcolor: 'accent.main' } }}>
                {sending ? <CircularProgress size={20} color="inherit" /> : <SendRounded />}
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
      </Box>
    </>
  );
  if (inline)
    return (
      <Box component="aside" role="complementary" aria-label="Comments" className="anim-fade-in" sx={{ width: { xs: 340, lg: 380 }, flexShrink: 0, position: 'sticky', top: 0, height: 'var(--app-h)', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', borderLeft: 1, borderColor: 'divider' }}>
        {content}
      </Box>
    );
  return (
    <Drawer
      anchor={phone ? 'bottom' : 'right'}
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: phone
            ? { height: '85dvh', borderRadius: '28px 28px 0 0', display: 'flex', flexDirection: 'column' }
            : { width: 400, maxWidth: '100vw', borderRadius: '28px 0 0 28px', display: 'flex', flexDirection: 'column' },
          role: 'dialog',
          'aria-label': 'Comments',
        },
      }}
    >
      {content}
    </Drawer>
  );
}
