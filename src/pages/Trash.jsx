import { useEffect, useMemo, useRef, useState } from 'react';
import { AppBar, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ListItemIcon, Menu, MenuItem, Stack, Toolbar, Tooltip, Typography } from '@mui/material';
import RestoreFromTrash from '@mui/icons-material/RestoreFromTrash';
import DeleteForeverOutlined from '@mui/icons-material/DeleteForeverOutlined';
import DeleteSweepOutlined from '@mui/icons-material/DeleteSweepOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import Close from '@mui/icons-material/Close';
import SelectAll from '@mui/icons-material/SelectAll';
import { useNavigate } from 'react-router-dom';
import { useNotes } from '../hooks';
import { t, tn, txn } from '../i18n';
import { FROM_TRASH, purgeNotes, updateNotes } from '../notes';
import { useShell } from '../components/shell';
import { useAuth } from '../AuthContext';
import { useBackToClose } from '../backstack';
import { navTransition } from '../motion';
import NoteCard from '../components/NoteCard';
import { searchText } from '../components/noteCardParts';
import { cardColumns } from '../textScale';
import { useSelectScope } from '../components/selectScope';
import { SearchHeader, SkeletonGrid } from './notes/SearchHeader';
import Page from '../components/Page';
import { atEnd } from '../components/edges';
import PageHeading from '../components/PageHeading';

const DAY = 24 * 3600e3;
const daysLeft = (n) => (n.deleted_at ? Math.max(0, 30 - Math.floor((Date.now() - new Date(n.deleted_at)) / DAY)) : 30);

// Trash uses the same search bar and cards as the other views. Tapping a card selects it;
// Restore and Delete forever act on the selection, and Empty trash is in the menu.
export default function Trash() {
  const notes = useNotes({ trash: true });
  const { toast, rail } = useShell();
  const { user } = useAuth();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [confirm, setConfirm] = useState(null); // 'all' | 'selected'
  const [menuEl, setMenuEl] = useState(null);
  const searchRef = useRef(null);
  const selecting = selected.size > 0;
  const clearSel = () => setSelected(new Set());
  useBackToClose(selecting, clearSel);
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e) => e.key === 'Escape' && clearSel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selecting]);

  const shown = useMemo(() => {
    const list = notes || [];
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return list;
    return list.filter((n) => terms.every((t) => searchText(n).includes(t)));
  }, [notes, q]);
  const selectScope = useSelectScope(selecting, selected, shown);

  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const restore = async () => {
    const ids = [...selected];
    clearSel();
    const { count } = await updateNotes(ids, FROM_TRASH);
    toast(tn(count, 'Note restored', '{n} notes restored'));
  };
  const purge = async () => {
    const targets = confirm === 'all' ? (notes || []).map((n) => n.id) : [...selected];
    setConfirm(null);
    clearSel();
    await purgeNotes(targets);
    toast(confirm === 'all' ? t('Trash emptied') : tn(targets.length, 'Deleted forever', '{n} notes deleted forever'));
  };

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

  return (
    <Page
      header={
        <>
          {selecting ? (
            <AppBar position="sticky" sx={{ pt: 'env(safe-area-inset-top)', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
              <Toolbar>
                <IconButton edge="start" color="inherit" aria-label={t('Clear selection')} onClick={clearSel}>
                  <Close />
                </IconButton>
                <Typography variant="h6" noWrap sx={{ flex: 1, minWidth: 0, ml: 1 }}>
                  {txn(selected.size, '{n} <w>selected</w>', '{n} <w>selected</w>', {
                    w: (c) => (
                      <Box component="span" sx={{ '@media (max-width:419px)': { display: 'none' } }}>
                        {c}
                      </Box>
                    ),
                  })}
                </Typography>
                <Tooltip title={t('Select all')}>
                  <IconButton color="inherit" aria-label={t('Select all')} onClick={() => setSelected(new Set(shown.map((n) => n.id)))}>
                    <SelectAll />
                  </IconButton>
                </Tooltip>
                {/* Words, not two similar bin icons. */}
                <Button color="inherit" startIcon={<RestoreFromTrash />} onClick={restore} sx={{ ml: 0.5, fontWeight: 600 }}>
                  {t('Restore')}
                </Button>
                <Button color="inherit" startIcon={<DeleteForeverOutlined />} onClick={() => setConfirm('selected')} sx={{ ml: 0.5, fontWeight: 600, '& .MuiButton-startIcon': { display: { xs: 'none', sm: 'inherit' } } }}>
                  {t('Delete forever')}
                </Button>
              </Toolbar>
            </AppBar>
          ) : (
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
            />
          )}
        </>
      }
    >
      <PageHeading>{t('Trash')}</PageHeading>
      <Box sx={{ p: 1.5, pb: 6, maxWidth: 1200, mx: 'auto' }}>
        {notes?.length > 0 && (
          <Typography variant="body2" color="textSecondary" sx={{ px: 1, pb: 1.5 }}>
            {t('Notes in trash are deleted forever after 30 days. Tap a note to select it.')}
          </Typography>
        )}
        {!notes && <SkeletonGrid />}
        {notes?.length === 0 && (
          <Stack sx={{ alignItems: 'center', mt: 12, color: 'text.secondary' }} spacing={1}>
            <DeleteSweepOutlined sx={{ fontSize: 72, color: 'text.disabled' }} />
            <Typography variant="h6">{t('Trash is empty')}</Typography>
            <Typography variant="body2">{t('Notes you delete stay here for 30 days.')}</Typography>
          </Stack>
        )}
        {notes?.length > 0 && shown.length === 0 && (
          <Typography color="textSecondary" align="center" sx={{ mt: 8 }}>
            {t('No notes in trash match “{query}”', { query: q })}
          </Typography>
        )}
        <Box {...selectScope} sx={cardColumns}>
          {shown.map((n) => {
            const left = daysLeft(n);
            return (
              <NoteCard
                key={n.id}
                note={n}
                q={q.trim()}
                selected={selected.has(n.id)}
                onLongPress={() => setSelected((s) => (s.has(n.id) ? s : new Set(s).add(n.id)))}
                onClick={() => toggle(n.id)}
                caption={tn(left, '{n} day left', '{n} days left')}
              />
            );
          })}
        </Box>
      </Box>
      <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
        <DialogTitle>{confirm === 'all' ? t('Empty trash?') : t('Delete forever?')}</DialogTitle>
        <DialogContent>
          <Typography color="textSecondary">
            {confirm === 'all'
              ? tn(notes?.length || 0, "The {n} note in trash will be permanently deleted. This can't be undone.", "All {n} notes in trash will be permanently deleted. This can't be undone.")
              : tn(selected.size || 1, "This note will be permanently deleted. This can't be undone.", "These {n} notes will be permanently deleted. This can't be undone.")}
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
