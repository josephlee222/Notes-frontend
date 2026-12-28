import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ListItemIcon, Menu, MenuItem, Toolbar, Tooltip, Typography, useMediaQuery } from '@mui/material';
import RestoreFromTrash from '@mui/icons-material/RestoreFromTrash';
import DeleteForeverOutlined from '@mui/icons-material/DeleteForeverOutlined';
import DeleteSweepOutlined from '@mui/icons-material/DeleteSweepOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import Close from '@mui/icons-material/Close';
import SelectAll from '@mui/icons-material/SelectAll';
import { useNavigate } from 'react-router-dom';
import { lazyDialog } from '../lazyDialog';
import { useNotes } from '../hooks';
import { t, tn } from '../i18n';
import { FROM_TRASH, purgeNotes, updateNotes } from '../notes';
import { useShell } from '../components/shell';
import { useAuth } from '../AuthContext';
import { useBackToClose } from '../backstack';
import { Glide, GLIDE_BOX, navTransition, SPLIT_QUERY } from '../motion';
import NoteCard from '../components/NoteCard';
import { estimateCard, searchNotes } from '../components/noteCardParts';
import Masonry from '../components/Masonry';
import { CARDS_MAX, useColumns } from '../components/masonryLayout';
import EmptyState from '../components/EmptyState';
import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import { useSelectScope } from '../components/selectScope';
import { SearchHeader, SkeletonGrid } from './notes/SearchHeader';
import { useKeepFocus } from './notes/useKeepFocus';
import Page from '../components/Page';
import SelectedCount from '../components/SelectedCount';
import { atEnd } from '../components/edges';
import PageHeading from '../components/PageHeading';
import { useLatest } from '../useLatest';
import { isEscape } from '../keys';

const TrashedNoteDialog = lazyDialog(() => import('./notes/TrashedNoteDialog'));

const DAY = 24 * 3600e3;
const daysLeft = (n) => (n.deleted_at ? Math.max(0, 30 - Math.floor((Date.now() - new Date(n.deleted_at)) / DAY)) : 30);

const daysText = (n) => tn(daysLeft(n), '{n} day left', '{n} days left');

const BAR_BUTTON = { ml: { xs: 0, sm: 0.5 }, px: { xs: 1, sm: 2.5 }, fontWeight: 600, flexShrink: 0, '& .MuiButton-startIcon': { display: { xs: 'none', sm: 'inherit' } } };

// Trash uses the same search bar and cards as the other views. Tapping a card opens the note to read, a long press or
// right-click selects it; Restore and Delete forever act on the selection or the open note, and Empty trash is in the menu.
export default function Trash() {
  const notes = useNotes({ trash: true });
  const { toast, rail } = useShell();
  const { user } = useAuth();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [reading, setReading] = useState({ open: false, note: null });
  const [confirm, setConfirm] = useState(null); // 'all', or the ids of the notes to delete forever
  const [menuEl, setMenuEl] = useState(null);
  const searchRef = useRef(null);
  const cardsRef = useRef(null);
  const selecting = selected.size > 0;
  const clearSel = () => setSelected(new Set());
  useBackToClose(selecting, clearSel);

  const shown = useMemo(() => searchNotes(notes || [], q), [notes, q]);
  const selectScope = useSelectScope(selecting, selected, shown);
  const keepFocus = useKeepFocus(shown);
  const leaveSel = useLatest(() => {
    keepFocus([...selected][0]);
    clearSel();
  });
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e) => isEscape(e) && leaveSel.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selecting, leaveSel]);

  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const closeNote = () => setReading((r) => ({ ...r, open: false }));
  const restore = async (ids) => {
    keepFocus(ids[0]);
    clearSel();
    closeNote();
    const { count, undo } = await updateNotes(ids, FROM_TRASH);
    toast(tn(count, 'Note restored', '{n} notes restored'), count > 0 && { label: t('Undo'), onClick: undo });
  };
  const purge = async () => {
    const targets = confirm === 'all' ? (notes || []).map((n) => n.id) : confirm;
    keepFocus(targets[0]);
    setConfirm(null);
    clearSel();
    closeNote();
    await purgeNotes(targets);
    toast(confirm === 'all' ? t('Trash emptied') : tn(targets.length, 'Deleted forever', '{n} notes deleted forever'));
  };

  // The same functions for every card, so that a card is only drawn again when it changes (as in the notes list).
  const latest = useLatest({
    click: (n) => (selecting ? toggle(n.id) : setReading({ open: true, note: n })),
    select: (n) => setSelected((s) => (s.has(n.id) ? s : new Set(s).add(n.id))),
    action: (what, n) => (what === 'restore' ? restore([n.id]) : what === 'purge' ? setConfirm([n.id]) : latest.current.select(n)),
  });
  const act = useMemo(() => Object.fromEntries(['click', 'select', 'action'].map((k) => [k, (...a) => latest.current[k](...a)])), [latest]);
  const columns = useColumns();
  const wide = useMediaQuery(SPLIT_QUERY);
  const renderCard = (n) => (
    <NoteCard key={n.id} note={n} q={q.trim()} selected={selected.has(n.id)} onLongPress={act.select} onClick={act.click} onAction={act.action} caption={daysText(n)} />
  );

  const menuButton = (
    <>
      <Tooltip title={t('More')}>
        <IconButton aria-label={t('Trash options')} onClick={(e) => setMenuEl(e.currentTarget)} disabled={!notes?.length}>
          <MoreVert />
        </IconButton>
      </Tooltip>
      <Menu {...atEnd} anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
        <MenuItem
          onClick={() => {
            setMenuEl(null);
            keepFocus(shown[0]?.id);
            setSelected(new Set(shown.map((n) => n.id)));
          }}
        >
          <ListItemIcon>
            <SelectAll />
          </ListItemIcon>
          {t('Select all')}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMenuEl(null);
            setConfirm('all');
          }}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon sx={{ color: 'inherit' }}>
            <DeleteSweepOutlined />
          </ListItemIcon>
          {t('Empty trash')}
        </MenuItem>
      </Menu>
    </>
  );

  // It covers the search bar rather than taking its place: that one is higher, and the cards would jump under the finger.
  const selectionBar = (
    <Box
      role="toolbar"
      aria-label={t('Selected notes')}
      className="anim-fade-in"
      sx={{ position: 'absolute', inset: 0, zIndex: 1, display: 'flex', alignItems: 'center', pt: 'env(safe-area-inset-top)', pl: 'var(--edge-l)', pr: 'var(--edge-r)', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}
    >
      <Toolbar sx={{ flex: 1, minWidth: 0 }}>
        <IconButton edge="start" color="inherit" aria-label={t('Clear selection')} onClick={() => leaveSel.current()}>
          <Close />
        </IconButton>
        <SelectedCount n={selected.size} />
        <Tooltip title={t('Select all')}>
          <IconButton color="inherit" aria-label={t('Select all')} onClick={() => setSelected(new Set(shown.map((n) => n.id)))}>
            <SelectAll />
          </IconButton>
        </Tooltip>
        {/* Words, not two similar bin icons, which only take room on a phone. */}
        <Button color="inherit" startIcon={<RestoreFromTrash />} onClick={() => restore([...selected])} sx={BAR_BUTTON}>
          {t('Restore')}
        </Button>
        <Button color="inherit" startIcon={<DeleteForeverOutlined />} onClick={() => setConfirm([...selected])} sx={{ ...BAR_BUTTON, mr: { xs: -1, sm: 0 } }}>
          {t('Delete forever')}
        </Button>
      </Toolbar>
    </Box>
  );

  return (
    <Page
      header={
        <SearchHeader
          inputRef={searchRef}
          q={q}
          setQ={setQ}
          rail={rail}
          sortButton={menuButton}
          user={user}
          onAvatar={(page) => nav(page ? `/settings?page=${page}` : '/settings')}
          title={{ label: t('Trash'), icon: <DeleteOutline />, view: true }}
          onClearTitle={() => navTransition('fade', () => nav('/'))}
          overlay={selecting && selectionBar}
          covered={selecting}
        />
      }
    >
      <PageHeading>{t('Trash')}</PageHeading>
      <Box sx={{ p: 1.5, pb: 6, maxWidth: CARDS_MAX, mx: 'auto' }}>
        {notes?.length > 0 && (
          <Typography variant="body2" color="textSecondary" sx={{ px: 1, pb: 1.5 }}>
            {t('Notes in trash are deleted forever after 30 days. Tap a note to read it.')}
          </Typography>
        )}
        {!notes && <SkeletonGrid />}
        {notes?.length === 0 && (
          <EmptyState icon={DeleteSweepOutlined} title={t('Trash is empty')} text={t('Notes you delete stay here for 30 days.')} />
        )}
        {notes?.length > 0 && shown.length === 0 && (
          <EmptyState icon={SearchOffRounded} title={t('No notes in trash match “{query}”', { query: q.trim() })} sx={{ overflowWrap: 'anywhere' }}>
            <Button
              onClick={(e) => {
                setQ('');
                if (!e.detail) searchRef.current?.focus(); // pressed with the keyboard, and the button goes
              }}
              sx={{ mt: 1 }}
            >
              {t('Clear search')}
            </Button>
          </EmptyState>
        )}
        {/* (Turning a phone keeps the place in the list, and cards glide together when one goes, as in the other lists.) */}
        <Glide box={cardsRef} items={shown} scope={q.trim()} columns={columns} />
        <Box {...selectScope}>
          <div ref={cardsRef} style={GLIDE_BOX}>
            <Masonry items={shown} columns={columns} estimate={estimateCard} renderItem={renderCard} skipOffscreen={!wide} />
          </div>
        </Box>
      </Box>
      <TrashedNoteDialog
        open={reading.open}
        note={reading.note}
        left={reading.note && daysText(reading.note)}
        onClose={closeNote}
        onRestore={() => restore([reading.note.id])}
        onPurge={() => setConfirm([reading.note.id])}
      />
      <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
        <DialogTitle>{confirm === 'all' ? t('Empty trash?') : t('Delete forever?')}</DialogTitle>
        <DialogContent>
          <Typography color="textSecondary">
            {confirm === 'all'
              ? tn(notes?.length || 0, "The {n} note in trash will be permanently deleted. This can't be undone.", "All {n} notes in trash will be permanently deleted. This can't be undone.")
              : tn(confirm?.length || 1, "This note will be permanently deleted. This can't be undone.", "These {n} notes will be permanently deleted. This can't be undone.")}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirm(null)}>
            {t('Cancel')}
          </Button>
          <Button variant="contained" color="error" onClick={purge}>
            {t('Delete forever')}
          </Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}
