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
import { createNote } from '../notes';

const SWIPE_AT = 0.35;

function plain(md) {
  return (md || '')
    .replace(/!\[[^\]]*]\([^)]*\)/g, '🖼 ')
    .replace(/^\s*[-*]\s+\[( |x)]\s*/gim, (_, c) => (c === ' ' ? '☐ ' : '☑ '))
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstImage(md) {
  const m = /!\[[^\]]*]\(([^)\s]+)/.exec(md || '');
  return m ? m[1] : null;
}

function fmt(iso) {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString();
}

function NoteCard({ note, onClick, onSwipe, named }) {
  const img = firstImage(note.content);
  const text = plain(note.content);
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
        onSwipe(dir > 0 ? 'pin' : 'trash');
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
            color: pinSide ? 'primary.contrastText' : '#fff',
            opacity: 0.35 + progress * 0.65,
          }}
        >
          {pinSide ? (
            note.pinned ? <PushPinOutlined sx={{ transform: `scale(${0.8 + progress * 0.4})` }} /> : <PushPin sx={{ transform: `scale(${0.8 + progress * 0.4})` }} />
          ) : (
            <DeleteOutlined sx={{ transform: `scale(${0.8 + progress * 0.4})` }} />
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
              {note.title || (text ? '' : 'Untitled')}
            </Typography>
            {note.pinned && <PushPin fontSize="small" sx={{ color: 'primary.main', transform: 'rotate(45deg)' }} />}
          </Stack>
          {text && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 0.5, display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
            >
              {text}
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
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');
  const [params] = useSearchParams();
  const tag = params.get('tag');
  const folder = params.get('folder');
  const reminders = params.get('view') === 'reminders';
  const heading = tag || folder || (reminders ? 'Reminders' : 'Notes');

  const filtered = useMemo(() => {
    if (!notes) return [];
    // Blank notes only exist while being written; they're dropped when the editor closes.
    let list = notes.filter((n) => n.title || n.content);
    if (tag) list = list.filter((n) => (n.tags || []).includes(tag));
    if (folder) list = list.filter((n) => n.folder === folder);
    if (reminders)
      list = list.filter((n) => n.reminder_at).sort((a, b) => a.reminder_at.localeCompare(b.reminder_at));
    const s = q.trim().toLowerCase();
    if (!s) return list;
    return list.filter((n) => `${n.title}\n${n.content}\n${(n.tags || []).join(' ')}`.toLowerCase().includes(s));
  }, [notes, q, tag, folder, reminders]);

  const total = notes ? notes.filter((n) => n.title || n.content).length : 0;
  const pinned = filtered.filter((n) => n.pinned);
  const others = filtered.filter((n) => !n.pinned);

  const newNote = async () => {
    const n = await createNote({ ...(tag ? { tags: [tag] } : {}), ...(folder ? { folder } : {}) });
    // The FAB expands into the new note.
    if (fabRef.current) {
      fabRef.current.style.viewTransitionName = `note-${n.id}`;
      fabRef.current.style.viewTransitionClass = 'note';
    }
    navTransition('open', () => nav(`/note/${n.id}`, { state: { isNew: true, note: n } }));
  };

  const open = (n) => navTransition('open', () => nav(`/note/${n.id}`, { state: { note: n } }));

  const onSwipe = async (n, action) => {
    if (action === 'trash') {
      await deleteNote(n.id);
      toast('Moved to trash', { label: 'Undo', onClick: () => restoreNote(n.id) });
    } else {
      await updateNote(n.id, { pinned: !n.pinned });
      toast(n.pinned ? 'Unpinned' : 'Pinned', { label: 'Undo', onClick: () => updateNote(n.id, { pinned: n.pinned }) });
    }
  };

  // Only the first cards get shared-element names, to keep transitions cheap.
  const namedIds = new Set(filtered.slice(0, 40).map((n) => n.id));
  const grid = (list) => (
    <Box sx={{ columnCount: { xs: 2, sm: 3, md: 4 }, columnGap: 1.5 }}>
      {list.map((n) => (
        <NoteCard key={n.id} note={n} named={namedIds.has(n.id)} onClick={() => open(n)} onSwipe={(a) => onSwipe(n, a)} />
      ))}
    </Box>
  );

  return (
    <>
      <TopBar title={searching ? '' : heading}>
        {searching ? (
          <Box sx={{ position: 'absolute', left: 56, right: 96, display: 'flex' }}>
            <InputBase
              autoFocus
              placeholder="Search notes"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              sx={{ color: 'inherit', flex: 1, fontSize: 18 }}
            />
          </Box>
        ) : null}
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
            {reminders ? 'No notes with reminders.' : 'No notes here yet.'}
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
        onClick={newNote}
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
    </>
  );
}
