// Comments on a shared note: read, add, edit, resolve and delete without changing the note text.
import { colorFor, initials } from '../../people';
import { useEffect, useRef, useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Collapse, IconButton, InputBase, Link, ListItemIcon, Menu, MenuItem, Stack, Tooltip, Typography } from '@mui/material';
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
import { Api } from '../../api';
import { useOnline } from '../../hooks';
import Ask from '../../components/Ask';
import { useShell } from '../../components/shell';
import NotePanel from '../../components/NotePanel';
import { dateTime, dateOnly, formatDate } from '../../format';
import { num, t } from '../../i18n';
import { isEnter } from '../../keys';
import { addressesIn } from '../../markdown/addresses';
import { chevronTransition, Flip } from '../../motion';
import { personColor } from '../../people';
import { onSignOut } from '../../session';
import { useResetOn } from '../../useReset';
import { keepCount } from './count';

const POLL_MS = 10000;
// Comments that were begun: what was typed is still there when the panel is closed, or another note opened, before sending.
const begun = new Map(); // note id -> text
// The one being sent, so that a panel opened again meanwhile doesn't offer to send it a second time.
const leaving = new Map(); // note id -> promise of the comment, null when that failed
onSignOut('comments', () => begun.clear());
const ids = (list) => list.map((c) => c.id).join();

// A comment is plain text, but the web and mail addresses in it open.
const withLinks = (text) => {
  const out = [];
  let at = 0;
  for (const { start, end, href } of addressesIn(text)) {
    out.push(text.slice(at, start), <Link key={start} href={href} color="inherit" {...(href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })}>{text.slice(start, end)}</Link>);
    at = end;
  }
  return [...out, text.slice(at)];
};

const quoteOf = (anchor) => {
  if (!anchor) return null;
  try {
    return JSON.parse(anchor).quote || null;
  } catch {
    return null;
  }
};

function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return t('just now');
  if (s < 3600) return t('{n} min ago', { n: Math.floor(s / 60) });
  if (s < 86400) return t('{n} h ago', { n: Math.floor(s / 3600) });
  const d = new Date(iso);
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return t('Yesterday');
  if (s < 86400 * 7) return formatDate(d, { weekday: 'long' });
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
    <Box component="li" data-flip={c.id} sx={{ listStyle: 'none', display: 'flex', gap: 1.5, py: 1.5, opacity: c.resolved ? 0.75 : 1 }}>
      <Avatar sx={{ width: 32, height: 32, fontSize: 13, fontWeight: 600, ...(c.mine ? { bgcolor: 'accent.main', color: 'accent.contrastText' } : c.user_id != null ? { bgcolor: colorFor(c.user_id), color: '#fff' } : personColor(c.username, theme.palette.mode)) }}>
        {initials(c.display_name || c.username)}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap sx={{ minWidth: 0 }}>
            {c.mine ? t('You') : name}
          </Typography>
          <Typography variant="caption" color="textSecondary" sx={{ flexShrink: 0 }} title={dateTime(c.created_at)}>
            {timeAgo(c.created_at)}
          </Typography>
          {c.resolved && <Chip size="small" label={t('Resolved')} icon={<CheckCircleOutline />} sx={{ height: 20, '& .MuiChip-label': { px: 0.75, fontSize: 11 } }} />}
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
              sx={{ px: 1.5, py: 1, borderRadius: '12px', bgcolor: alpha(theme.palette.text.primary, 0.06), fontSize: '0.9375rem' }}
              inputProps={{ 'aria-label': t('Edit comment'), maxLength: 5000 }}
            />
            <Stack direction="row" sx={{ justifyContent: 'flex-end', gap: 1, mt: 0.5 }}>
              <Button color="inherit" size="small" onClick={() => (setEditing(false), setText(c.body))}>
                {t('Cancel')}
              </Button>
              <Button size="small" variant="contained" disabled={!text.trim()} onClick={async () => (await onEdit(c, text.trim())) && setEditing(false)}>
                {t('Save')}
              </Button>
            </Stack>
          </Box>
        ) : (
          <Typography variant="body2" sx={{ mt: 0.25, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: '0.9375rem', lineHeight: 1.5 }}>
            {withLinks(c.body)}
          </Typography>
        )}
      </Box>
      {hasMenu && !editing && (
        <IconButton size="small" aria-label={t('Comment options')} onClick={(e) => setMenuEl(e.currentTarget)} sx={{ alignSelf: 'flex-start', mt: -0.5 }}>
          <MoreVert fontSize="small" />
        </IconButton>
      )}
      <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
        {c.can_resolve && (
          <MenuItem onClick={() => (setMenuEl(null), onResolve(c, !c.resolved))}>
            <ListItemIcon>{c.resolved ? <ReplayRounded /> : <CheckCircleOutline />}</ListItemIcon>
            {t(c.resolved ? 'Reopen' : 'Resolve')}
          </MenuItem>
        )}
        {c.can_edit && (
          <MenuItem onClick={() => (setMenuEl(null), setEditing(true))}>
            <ListItemIcon>
              <EditOutlined />
            </ListItemIcon>
            {t('Edit')}
          </MenuItem>
        )}
        {c.can_delete && (
          <MenuItem onClick={() => (setMenuEl(null), onDelete(c))}>
            <ListItemIcon>
              <DeleteOutline />
            </ListItemIcon>
            {t('Delete')}
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
}

export default function CommentsPanel({ open, onClose, noteId, quote: initialQuote, inline = false }) {
  const theme = useTheme();
  const online = useOnline();
  const { toast } = useShell();
  const [comments, setComments] = useState(null);
  const [error, setError] = useState('');
  const [text, setText] = useState(() => begun.get(noteId) || '');
  useEffect(() => {
    begun.set(noteId, text);
  }, [noteId, text]);
  const [quote, setQuote] = useState(null);
  const [sending, setSending] = useState(() => leaving.get(noteId));
  const [showResolved, setShowResolved] = useState(false);
  const [deleting, setDeleting] = useState(null); // the comment "Delete this comment?" is about
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useResetOn([open, initialQuote], () => {
    if (open) setQuote(initialQuote || null);
  });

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
          if (full || incoming.length)
            setComments((list) => {
              let next = full ? [] : [...(list || [])];
              for (const c of incoming) {
                next = next.filter((x) => x.id !== c.id);
                if (!c.deleted) next.push(c);
              }
              return next.sort((a, b) => a.created_at.localeCompare(b.created_at));
            });
          setError('');
        })
        .catch((e) => alive && setError(e.status === 409 ? t('Locked notes cannot have comments.') : e.status === 0 ? '' : e.message));
    load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), POLL_MS);
    window.addEventListener('online', load);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('online', load);
    };
  }, [open, noteId]);

  const open_ = (comments || []).filter((c) => !c.resolved);
  const resolved = (comments || []).filter((c) => c.resolved);
  const total = comments?.length;
  useEffect(() => {
    if (total !== undefined) keepCount(noteId, open_.length, total).catch(() => {});
  }, [noteId, open_.length, total]);

  // The row a menu belonged to goes, or is drawn anew in the other list: the focus stays among the comments.
  const keepFocus = () => requestAnimationFrame(() => document.activeElement === document.body && listRef.current?.focus({ preventScroll: true }));

  const replace = (c) => setComments((list) => (list || []).map((x) => (x.id === c.id ? c : x)));
  const send = () => {
    const body = text.trim();
    if (!body || sending) return;
    const gone = Api.addComment(noteId, body, quote ? JSON.stringify({ quote: quote.slice(0, 400) }) : null)
      .catch((e) => void toast(e.message || t('Could not post the comment')))
      .then((c) => {
        leaving.delete(noteId);
        // (Only what was sent goes: the next one may have been begun while the server took its time.)
        const now = begun.get(noteId) || '';
        if (c && now.startsWith(text)) begun.set(noteId, now.slice(text.length).trimStart());
        return c;
      });
    leaving.set(noteId, gone);
    setSending(gone);
  };
  useEffect(() => {
    if (!sending) return undefined;
    let alive = true;
    sending.then((c) => {
      if (!alive) return;
      setSending(null);
      if (!c) return;
      setComments((list) => [...(list || []).filter((x) => x.id !== c.id), c]);
      setText(begun.get(noteId));
      setQuote(null);
      requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }));
    });
    return () => {
      alive = false;
    };
  }, [noteId, sending]);
  const edit = async (c, body) => {
    try {
      replace(await Api.updateComment(noteId, c.id, { body }));
      return true;
    } catch (e) {
      toast(e.message);
      return false;
    }
  };
  const resolve = async (c, done) => {
    try {
      replace(await Api.updateComment(noteId, c.id, { resolved: done }));
      keepFocus();
      toast(t(done ? 'Comment resolved' : 'Comment reopened'));
    } catch (e) {
      toast(e.message);
    }
  };
  const remove = async (c) => {
    try {
      await Api.deleteComment(noteId, c.id);
      setComments((list) => (list || []).filter((x) => x.id !== c.id));
      keepFocus();
      toast(t('Comment deleted'));
    } catch (e) {
      toast(e.message);
    }
  };

  const item = (c) => <Comment key={c.id} c={c} onEdit={edit} onResolve={resolve} onDelete={setDeleting} />;

  return (
    <NotePanel open={open} onClose={onClose} inline={inline} label={t('Comments')} title={open_.length ? t('Comments ({n})', { n: num(open_.length) }) : t('Comments')}>
      <Box ref={listRef} tabIndex={-1} sx={{ flex: 1, overflowY: 'auto', px: 2.5, outline: 'none' }}>
        <Flip box={listRef} on={`${ids(open_)}|${ids(resolved)}`} />
        {error && <Alert severity="info" sx={{ mb: 1 }}>{error}</Alert>}
        {!comments && !error && (online ? <CircularProgress size={24} sx={{ display: 'block', mx: 'auto', mt: 4 }} /> : <Typography color="textSecondary" sx={{ mt: 2 }}>{t('Connect to the internet to see comments.')}</Typography>)}
        {comments && !comments.length && (
          <Stack sx={{ alignItems: 'center', textAlign: 'center', color: 'text.secondary', mt: 5, gap: 1 }}>
            <ChatBubbleOutlineRounded sx={{ fontSize: 48, color: 'primary.main' }} />
            <Typography>{t('No comments yet. Comments let people discuss this note without changing it.')}</Typography>
          </Stack>
        )}
        <Box component="ul" sx={{ m: 0, p: 0 }}>
          {open_.map(item)}
        </Box>
        {resolved.length > 0 && (
          <>
            <Button color="inherit" onClick={() => setShowResolved(!showResolved)} startIcon={<ExpandMore sx={{ transform: showResolved ? 'none' : 'rotate(-90deg)', transition: chevronTransition }} />} sx={{ color: 'text.secondary', my: 1, ml: -1 }} aria-expanded={showResolved}>
              {t('{n} resolved', { n: num(resolved.length) })}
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
            <Typography variant="body2" color="textSecondary" noWrap sx={{ flex: 1, fontStyle: 'italic' }}>
              {quote}
            </Typography>
            <IconButton size="small" aria-label={t('Remove quote')} onClick={() => setQuote(null)}>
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
            placeholder={online ? t('Add a comment') : t("You're offline")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (isEnter(e) && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                send();
              }
            }}
            inputProps={{ 'aria-label': t('Add a comment'), maxLength: 5000, enterKeyHint: 'enter' }}
            sx={{ px: 2, py: 1.25, borderRadius: '24px', bgcolor: alpha(theme.palette.text.primary, 0.06), fontSize: 'max(16px, 1rem)' }}
          />
          <Tooltip title={t('Send')}>
            <span>
              <IconButton aria-label={t('Send comment')} onClick={send} disabled={!text.trim() || !!sending || !online} sx={{ bgcolor: text.trim() ? 'accent.main' : 'transparent', color: text.trim() ? 'accent.contrastText' : undefined, '&:hover': { bgcolor: 'accent.main' } }}>
                {sending ? <CircularProgress size={20} color="inherit" /> : <SendRounded />}
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
      </Box>
      <Ask open={!!deleting} title={t('Delete this comment?')} text={t("This can't be undone.")} onClose={() => setDeleting(null)}>
        <Button color="inherit" onClick={() => setDeleting(null)}>
          {t('Cancel')}
        </Button>
        <Button color="error" onClick={() => (setDeleting(null), remove(deleting))}>
          {t('Delete')}
        </Button>
      </Ask>
    </NotePanel>
  );
}
