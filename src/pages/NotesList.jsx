import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Card, CardActionArea, CardContent, Fab, IconButton, InputBase, Stack, Typography } from '@mui/material';
import Add from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import Close from '@mui/icons-material/Close';
import PushPin from '@mui/icons-material/PushPin';
import StickyNote2Outlined from '@mui/icons-material/StickyNote2Outlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import { Chip, Skeleton } from '@mui/material';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import { navTransition, reducedMotion } from '../motion';
import { useShell } from '../components/shell';
import { deleteNote, restoreNote, updateNote } from '../notes';
import { useNavigate, useSearchParams } from 'react-router-dom';
import TopBar from '../components/TopBar';
import SyncIndicator from '../components/SyncIndicator';
import { useNotes } from '../hooks';
import { createNote, noteColor } from '../notes';
import { useTheme } from '@mui/material/styles';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import UnarchiveOutlined from '@mui/icons-material/UnarchiveOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutlined';
import SortIcon from '@mui/icons-material/Sort';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import { ListItemIcon, Menu, MenuItem } from '@mui/material';
import Check from '@mui/icons-material/Check';
import TemplatePicker from '../components/TemplatePicker';

const SWIPE_AT = 0.35;

function plain(md) {
  return (md || '')
    .replace(/!\[[^\]]*]\(([^)]*)\)/g, (_, u) => (/\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i.test(u) ? '🎤 ' : '🖼 '))
    .replace(/^\s*[-*]\s+\[( |x)]\s*/gim, (_, c) => (c === ' ' ? '☐ ' : '☑ '))
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function Highlight({ text, q }) {
  if (!q) return text;
  const terms = q.split(/\s+/).filter(Boolean).map(escapeRe);
  if (!terms.length) return text;
  const re = new RegExp(`(${terms.join('|')})`, 'ig');
  return text.split(re).map((part, i) =>
    i % 2 ? (
      <Box component="mark" key={i} sx={{ bgcolor: 'primary.light', color: 'inherit', borderRadius: '3px', px: 0.25 }}>
        {part}
      </Box>
    ) : (
      part
    ),
  );
}

// When searching, show the part of the note around the first match.
function snippet(text, q) {
  if (!q) return text;
  const first = q.split(/\s+/).filter(Boolean)[0];
  const i = first ? text.toLowerCase().indexOf(first.toLowerCase()) : -1;
  return i > 60 ? '…' + text.slice(i - 40) : text;
}

function firstImage(md) {
  const re = /!\[[^\]]*]\(([^)\s]+)/g;
  let m;
  while ((m = re.exec(md || ''))) if (!/\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i.test(m[1])) return m[1];
  return null;
}

function fmt(iso) {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString();
}

function NoteCard({ note, onClick, onSwipe, named, q, archiveView }) {
  const theme = useTheme();
  const locked = note.locked;
  const img = locked ? null : firstImage(note.content);
  const text = locked ? '' : snippet(plain(note.content), q);
  const tint = noteColor(note.color, theme.palette.mode);
  const ref = useRef(null);
  const drag = useRef(null);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState(0);
  const [settling, setSettling] = useState(false);

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, active: false, moved: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (!d.active) {
      if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) {
        drag.current = null; // vertical scroll wins
        return;
      }
      if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.5) {
        d.active = true;
        d.moved = true;
        setSettling(false);
        ref.current?.setPointerCapture(e.pointerId);
      } else return;
    }
    setDx(mx);
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.active) return;
    const w = ref.current?.offsetWidth || 200;
    setSettling(true);
    if (Math.abs(dx) > w * SWIPE_AT) {
      const dir = dx > 0 ? 1 : -1;
      setLeaving(dir);
      setDx(dir * (w + 40));
      setTimeout(() => {
        onSwipe(dir > 0 ? 'pin' : 'archive');
        setLeaving(0);
        setSettling(false);
        setDx(0);
      }, reducedMotion() ? 0 : 180);
    } else setDx(0);
    // swallow the click that follows a drag
    const stop = (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    ref.current?.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => ref.current?.removeEventListener('click', stop, { capture: true }), 50);
  };

  const progress = Math.min(1, Math.abs(dx) / ((ref.current?.offsetWidth || 200) * SWIPE_AT));
  const pinSide = dx > 0;

  return (
    <Box sx={{ position: 'relative', breakInside: 'avoid', mb: 1.5 }}>
      {dx !== 0 && (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            borderRadius: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: pinSide ? 'flex-start' : 'flex-end',
            px: 2.5,
            bgcolor: pinSide ? 'primary.main' : 'grey.700',
            ...(archiveView && pinSide ? { opacity: 0 } : {}),
            color: pinSide ? 'primary.contrastText' : '#fff',
            opacity: 0.35 + progress * 0.65,
          }}
        >
          {pinSide ? (
            note.pinned ? <PushPinOutlined sx={{ transform: `scale(${0.8 + progress * 0.4})` }} /> : <PushPin sx={{ transform: `scale(${0.8 + progress * 0.4})` }} />
          ) : archiveView ? (
            <UnarchiveOutlined sx={{ transform: `scale(${0.8 + progress * 0.4})` }} />
          ) : (
            <ArchiveOutlined sx={{ transform: `scale(${0.8 + progress * 0.4})` }} />
          )}
        </Box>
      )}
    <Card
      ref={ref}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      sx={{
        position: 'relative',
        touchAction: 'pan-y',
        ...(tint ? { bgcolor: tint, borderColor: 'transparent' } : {}),
        transform: dx ? `translateX(${dx}px)` : undefined,
        opacity: leaving ? 0 : 1,
        transition: settling ? 'transform 200ms cubic-bezier(0.2,0,0,1), opacity 180ms linear' : 'none',
        viewTransitionName: named ? `note-${note.id}` : undefined,
        viewTransitionClass: 'note',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      <CardActionArea onClick={onClick}>
        {img && <Box component="img" src={img} alt="" sx={{ width: '100%', maxHeight: 180, objectFit: 'cover', display: 'block' }} />}
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Stack sx={{ alignItems: 'flex-start' }} direction="row" spacing={1}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1, lineHeight: 1.3 }}>
              <Highlight text={note.title || (text || locked ? '' : 'Untitled')} q={q} />
            </Typography>
            {note.collaborator_count > 0 && <PeopleOutline fontSize="small" sx={{ color: 'text.secondary' }} />}
            {note.pinned && <PushPin fontSize="small" sx={{ color: 'primary.main', transform: 'rotate(45deg)' }} />}
          </Stack>
          {text && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 0.5, display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
            >
              <Highlight text={text} q={q} />
            </Typography>
          )}
          {locked && (
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 0.5, color: 'text.secondary' }}>
              <LockOutlined fontSize="small" />
              <Typography variant="body2">Locked</Typography>
            </Stack>
          )}
          {note.permission && note.permission !== 'owner' && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              Shared by {note.owner_name}
              {note.permission === 'view' ? ' · view only' : ''}
            </Typography>
          )}
          {(note.tags?.length > 0 || note.reminder_at) && (
            <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', rowGap: 0.5, mt: 1 }}>
              {note.reminder_at && (
                <Chip
                  size="small"
                  icon={<AlarmOutlined />}
                  label={new Date(note.reminder_at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  sx={{ height: 22, fontSize: 11 }}
                />
              )}
              {(note.tags || []).slice(0, 3).map((t) => (
                <Chip key={t} size="small" label={t} sx={{ height: 22, fontSize: 11 }} />
              ))}
            </Stack>
          )}
          <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 1 }}>
            {fmt(note.updated_at)}
            {note.dirty ? ' · not synced' : ''}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
    </Box>
  );
}

function SkeletonGrid() {
  const heights = [120, 180, 90, 150, 110, 160];
  return (
    <Box sx={{ columnCount: { xs: 2, sm: 3, md: 4 }, columnGap: 1.5 }} aria-busy="true" aria-label="Loading notes">
      {heights.map((h, i) => (
        <Skeleton key={i} variant="rounded" height={h} sx={{ mb: 1.5, borderRadius: '16px', breakInside: 'avoid' }} animation="wave" />
      ))}
    </Box>
  );
}

function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (Math.abs(y - last) > 8) {
          setHidden(y > last && y > 80);
          last = y;
        }
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return hidden;
}

export default function NotesList() {
  const notes = useNotes({ animate: true });
  const { toast } = useShell();
  const fabHidden = useHideOnScroll();
  const fabRef = useRef(null);
  const nav = useNavigate();
  const [searching, setSearching] = useState(() => new URLSearchParams(location.search).get('search') === '1');
  const [q, setQ] = useState('');
  const [params] = useSearchParams();
  const tag = params.get('tag');
  const folder = params.get('folder');
  const view = params.get('view');
  const reminders = view === 'reminders';
  const archiveView = view === 'archive';
  const sharedView = view === 'shared';
  const heading =
    tag || folder || (reminders ? 'Reminders' : archiveView ? 'Archive' : sharedView ? 'Shared with me' : 'Notes');
  const [sort, setSortState] = useState(() => localStorage.getItem('notes.sort') || 'updated');
  const setSort = (v) => {
    localStorage.setItem('notes.sort', v);
    setSortState(v);
  };
  const [sortEl, setSortEl] = useState(null);
  const [pickTemplate, setPickTemplate] = useState(false);

  const filtered = useMemo(() => {
    if (!notes) return [];
    // Blank notes only exist while being written; they're dropped when the editor closes.
    let list = notes.filter((n) => n.title || n.content);
    const s = q.trim().toLowerCase();
    // Search looks everywhere, including the archive. Otherwise the archive has its own view.
    if (!s) list = list.filter((n) => (archiveView ? n.archived : !n.archived));
    if (sharedView) list = list.filter((n) => n.permission && n.permission !== 'owner');
    if (sort === 'title') list = [...list].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    else if (sort === 'created') list = [...list].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    if (tag) list = list.filter((n) => (n.tags || []).includes(tag));
    if (folder) list = list.filter((n) => n.folder === folder);
    if (reminders)
      list = list.filter((n) => n.reminder_at).sort((a, b) => a.reminder_at.localeCompare(b.reminder_at));
    if (!s) return list;
    const terms = s.split(/\s+/).filter(Boolean);
    return list.filter((n) => {
      const hay = `${n.title}\n${n.locked ? '' : n.content}\n${(n.tags || []).join(' ')}\n${n.folder || ''}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [notes, q, tag, folder, reminders, archiveView, sharedView, sort]);

  const total = notes ? notes.filter((n) => n.title || n.content).length : 0;
  const pinned = archiveView ? [] : filtered.filter((n) => n.pinned);
  const others = archiveView ? filtered : filtered.filter((n) => !n.pinned);

  const newNote = async (fromTemplate) => {
    const base = fromTemplate ? { title: fromTemplate.title, content: fromTemplate.content, tags: fromTemplate.tags || [], color: fromTemplate.color || null } : {};
    const n = await createNote({ ...base, ...(tag ? { tags: [...new Set([...(base.tags || []), tag])] } : {}), ...(folder ? { folder } : {}) });
    // The FAB expands into the new note.
    if (fabRef.current && !base.content) {
      fabRef.current.style.viewTransitionName = `note-${n.id}`;
      fabRef.current.style.viewTransitionClass = 'note';
    }
    navTransition('open', () => nav(`/note/${n.id}`, { state: { isNew: true, note: n } }));
  };

  const open = (n) => navTransition('open', () => nav(`/note/${n.id}`, { state: { note: n } }));

  const onSwipe = async (n, action) => {
    if (action === 'archive') {
      const archived = !n.archived;
      await updateNote(n.id, { archived, pinned: archived ? false : n.pinned });
      toast(archived ? 'Archived' : 'Moved back to notes', {
        label: 'Undo',
        onClick: () => updateNote(n.id, { archived: n.archived, pinned: n.pinned }),
      });
    } else if (action === 'trash') {
      await deleteNote(n.id);
      toast('Moved to trash', { label: 'Undo', onClick: () => restoreNote(n.id) });
    } else {
      if (archiveView) return;
      await updateNote(n.id, { pinned: !n.pinned });
      toast(n.pinned ? 'Unpinned' : 'Pinned', { label: 'Undo', onClick: () => updateNote(n.id, { pinned: n.pinned }) });
    }
  };

  // Only the first cards get shared-element names, to keep transitions cheap.
  const namedIds = new Set(filtered.slice(0, 40).map((n) => n.id));
  const grid = (list) => (
    <Box sx={{ columnCount: { xs: 2, sm: 3, md: 4 }, columnGap: 1.5 }}>
      {list.map((n) => (
        <NoteCard
          key={n.id}
          note={n}
          q={q.trim()}
          archiveView={archiveView}
          named={namedIds.has(n.id)}
          onClick={() => open(n)}
          onSwipe={(a) => onSwipe(n, a)}
        />
      ))}
    </Box>
  );

  return (
    <>
      <TopBar title={searching ? '' : heading}>
        {searching ? (
          <Box sx={{ position: 'absolute', left: 56, right: 144, display: 'flex' }}>
            <InputBase
              autoFocus
              placeholder="Search notes"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              sx={{ color: 'inherit', flex: 1, fontSize: 18 }}
            />
          </Box>
        ) : null}
        <IconButton color="inherit" aria-label="Sort" onClick={(e) => setSortEl(e.currentTarget)}>
          <SortIcon />
        </IconButton>
        <Menu anchorEl={sortEl} open={!!sortEl} onClose={() => setSortEl(null)}>
          {[
            ['updated', 'Last edited'],
            ['created', 'Date created'],
            ['title', 'Title A to Z'],
          ].map(([k, label]) => (
            <MenuItem
              key={k}
              selected={sort === k}
              onClick={() => {
                setSort(k);
                setSortEl(null);
              }}
            >
              <ListItemIcon>{sort === k && <Check fontSize="small" />}</ListItemIcon>
              {label}
            </MenuItem>
          ))}
        </Menu>
        <IconButton
          color="inherit"
          aria-label={searching ? 'Close search' : 'Search'}
          onClick={() => {
            setSearching(!searching);
            setQ('');
          }}
        >
          {searching ? <Close /> : <SearchIcon />}
        </IconButton>
        <SyncIndicator />
      </TopBar>
      <Box sx={{ p: 1.5, pb: 12, maxWidth: 1200, mx: 'auto' }}>
        {notes && total > 0 && filtered.length === 0 && !q && (
          <Typography color="text.secondary" align="center" sx={{ mt: 8 }}>
            {reminders
              ? 'No notes with reminders.'
              : archiveView
                ? 'Nothing archived. Swipe a note left to archive it.'
                : sharedView
                  ? 'Nobody has shared a note with you yet.'
                  : 'No notes here yet.'}
          </Typography>
        )}
        {!notes && <SkeletonGrid />}
        {notes && total === 0 && (
          <Stack spacing={1} sx={{ alignItems: 'center', mt: 12, color: 'text.secondary' }}>
            <StickyNote2Outlined sx={{ fontSize: 72, color: 'primary.main' }} />
            <Typography variant="h6">No notes yet</Typography>
            <Typography variant="body2">Tap the + button to write your first note.</Typography>
          </Stack>
        )}
        {notes && total > 0 && filtered.length === 0 && q && (
          <Typography color="text.secondary" align="center" sx={{ mt: 8 }}>
            No notes match “{q}”
          </Typography>
        )}
        {pinned.length > 0 && (
          <>
            <Typography variant="overline" color="text.secondary" sx={{ px: 1 }}>
              Pinned
            </Typography>
            {grid(pinned)}
            {others.length > 0 && (
              <Typography variant="overline" color="text.secondary" sx={{ px: 1 }}>
                Others
              </Typography>
            )}
          </>
        )}
        {grid(others)}
      </Box>
      <Fab
        ref={fabRef}
        color="primary"
        aria-label="New note"
        onClick={() => newNote()}
        sx={{
          position: 'fixed',
          right: 20,
          bottom: 'calc(20px + env(safe-area-inset-bottom))',
          width: 64,
          height: 64,
          transform: fabHidden ? 'translateY(calc(100% + 40px)) scale(0.6)' : 'none',
          opacity: fabHidden ? 0 : 1,
          transition: 'transform 250ms cubic-bezier(0.2,0,0,1), opacity 200ms linear',
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
      >
        <Add fontSize="large" />
      </Fab>
      <Fab
        size="small"
        aria-label="New from template"
        onClick={() => setPickTemplate(true)}
        sx={{
          position: 'fixed',
          right: 32,
          bottom: 'calc(100px + env(safe-area-inset-bottom))',
          bgcolor: 'background.paper',
          color: 'text.primary',
          transform: fabHidden ? 'translateY(calc(100% + 120px)) scale(0.6)' : 'none',
          opacity: fabHidden ? 0 : 1,
          transition: 'transform 250ms cubic-bezier(0.2,0,0,1), opacity 200ms linear',
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
      >
        <DashboardCustomizeOutlined fontSize="small" />
      </Fab>
      <TemplatePicker
        open={pickTemplate}
        onClose={() => setPickTemplate(false)}
        onPick={(t) => {
          setPickTemplate(false);
          newNote(t);
        }}
      />
    </>
  );
}
