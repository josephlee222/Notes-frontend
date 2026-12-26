import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePref } from '../prefs';
import { Box, Button, Card, Divider, Fab, IconButton, ListItemIcon, Menu, MenuItem, Portal, Stack, Toolbar, Tooltip, Typography, useMediaQuery } from '@mui/material';
import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import TouchAppOutlined from '@mui/icons-material/TouchAppOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import { lazyDialog } from '../lazyDialog';
import PushPin from '@mui/icons-material/PushPin';
import StickyNote2Outlined from '@mui/icons-material/StickyNote2Outlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import { DUR, EASE, navTransition, SPLIT_QUERY, transition, useEnterClass, useMotionNav, useTransitionHold } from '../motion';
import { useShell } from '../components/shell';
import { addLabel, createNote, deleteNote, hasLabel, labelKey, NOTE_COLORS, restoreNote, updateNote } from '../notes';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSyncSummary } from '../components/syncSummary';
import { useNotes, useOnline, usePaused, useSyncState } from '../hooks';
import { getMeta } from '../db';
import { locale, t, tn, txn } from '../i18n';
import { sync } from '../sync';
import Refresh from '@mui/icons-material/Refresh';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import { useTheme } from '@mui/material/styles';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import UnarchiveOutlined from '@mui/icons-material/UnarchiveOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutlined';
import SortIcon from '@mui/icons-material/Sort';
import Check from '@mui/icons-material/Check';
import MoreVert from '@mui/icons-material/MoreVert';
import Masonry from '../components/Masonry';
import { useProgressiveCount } from '../components/masonryLayout';
import { buildLabelTree, useLabelPrefs } from '../labels';
import Page from '../components/Page';
import SearchFilters from '../components/SearchFilters';
import { hasFilters, inReminders, matchesFilters, NO_FILTERS } from '../components/noteFilters';
import { useAuth } from '../AuthContext';
import { moduleOn } from '../modules/state';
import { toggleTask } from '../markdown/text';
import { useBackToClose } from '../backstack';
import { Api } from '../api';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import SelectAll from '@mui/icons-material/SelectAll';
// Bulk colour and labels, and publishing a label: fetched when first opened.
const NotebookDialog = lazyDialog(() => import('../modules/notebooks/NotebookDialog'));
const LabelsDialog = lazyDialog(() => import('../components/NoteDialogs').then((m) => ({ default: m.LabelsDialog })));
const ColorDialog = lazyDialog(() => import('../components/MediaDialogs').then((m) => ({ default: m.ColorDialog })));
import { useLoad } from '../useReset';
import NoteCard from '../components/NoteCard';
import { useSelectScope } from '../components/selectScope';
import { estimateCard, searchText } from '../components/noteCardParts';
import { ErrorDetails, SearchHeader, SkeletonGrid } from './notes/SearchHeader';
import { useHideOnScroll } from './notes/useHideOnScroll';

export default function NotesList({ pane = false, activeId = null }) {
  const notes = useNotes({ animate: true });
  // Coming back from a note, the card it shrinks into must be on screen before the picture is taken.
  useTransitionHold(!notes);
  const motionNav = useMotionNav();
  const { toast } = useShell();
  const fabHidden = useHideOnScroll();
  const fabRef = useRef(null);
  const nav = useNavigate();
  const [q, setQ] = useState('');
  // Results follow the query a moment behind the field, so typing never waits for the cards to redraw.
  const sq = useDeferredValue(q);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [searchFocus, setSearchFocus] = useState(false);
  const [filterMenu, setFilterMenu] = useState(false);
  const prefs = useLabelPrefs();
  const [params] = useSearchParams();
  const tag = params.get('tag');
  const view = params.get('view');
  const { rail } = useShell();
  const { user } = useAuth();
  const [menuEl, setMenuEl] = useState(null);
  // A module's view is gone while the module is off: the list shows all notes instead.
  const reminders = view === 'reminders' && moduleOn(user, 'reminders');
  const archiveView = view === 'archive';
  const sharedView = view === 'shared';
  const heading = tag || (reminders ? t('Reminders') : archiveView ? t('Archive', { ctx: 'place' }) : sharedView ? t('Shared with me') : t('Notes'));
  const mainView = !tag && !view;
  const viewIcon = reminders ? <AlarmOutlined /> : archiveView ? <ArchiveOutlined /> : sharedView ? <PeopleOutline /> : null;
  const [sort, setSortState] = useState(() => localStorage.getItem('notes.sort') || 'updated');
  const setSort = (v) => {
    localStorage.setItem('notes.sort', v);
    setSortState(v);
  };
  const [sortEl, setSortEl] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [bulkDialog, setBulkDialog] = useState(null);
  const selecting = selected.size > 0;
  // One-time tip about multi-select, shown once a few notes exist.
  const [tipSeen, setTipSeen] = useState(() => localStorage.getItem('notes.tip.longpress') === '1');
  const dismissTip = () => setTipSeen(true);
  // Selecting shows the person already knows the trick.
  if (selecting && !tipSeen) setTipSeen(true);
  useEffect(() => {
    if (tipSeen) localStorage.setItem('notes.tip.longpress', '1');
  }, [tipSeen]);
  const theme = useTheme();
  const toggleSel = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  // A long press only ever selects, so a repeated trigger from one hold can't deselect.
  const addSel = (id) => setSelected((s) => (s.has(id) ? s : new Set(s).add(id)));
  const clearSel = () => setSelected(new Set());
  useBackToClose(selecting, clearSel);
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e) => e.key === 'Escape' && clearSel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selecting]);

  const filtered = useMemo(() => {
    if (!notes) return [];
    // Blank notes only exist while being written; they're dropped when the editor closes.
    let list = notes.filter((n) => n.title || n.content || n.encrypted);
    const s = sq.trim().toLowerCase();
    // Search looks everywhere, including the archive. Otherwise the archive has its own view.
    if (!s) list = list.filter((n) => (reminders ? inReminders(n) : archiveView ? n.archived : !n.archived));
    if (sharedView) list = list.filter((n) => n.permission && n.permission !== 'owner');
    if (sort === 'title') list = [...list].sort((a, b) => (a.title || '').localeCompare(b.title || '', locale()));
    else if (sort === 'created') list = [...list].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    if (tag) list = list.filter((n) => hasLabel(n, tag));
    if (reminders)
      list = list.filter((n) => n.reminder_at).sort((a, b) => a.reminder_at.localeCompare(b.reminder_at));
    if (hasFilters(filters)) list = list.filter((n) => matchesFilters(n, filters, hasLabel));
    if (!s) return list;
    const terms = s.split(/\s+/).filter(Boolean);
    return list.filter((n) => {
      const hay = searchText(n);
      return terms.every((t) => hay.includes(t));
    });
  }, [notes, sq, tag, reminders, archiveView, sharedView, sort, filters]);
  const filtering = !!sq.trim() || hasFilters(filters);
  // The filter row shows while searching: the field focused, a query typed or a filter set.
  const showFilters = !selecting && (filtering || searchFocus || filterMenu);
  const filterTree = useMemo(() => (showFilters ? buildLabelTree(notes || []) : { roots: [], byKey: new Map() }), [showFilters, notes]);

  const total = notes ? notes.filter((n) => n.title || n.content || n.encrypted).length : 0;
  // An empty list only means "no notes yet" once the server has said so. Before the first sync
  // on this device it shows placeholders, and if that sync fails it says so with Retry.
  const syncState = useSyncState();
  const syncSummary = useSyncSummary();
  const online = useOnline();
  const [syncedBefore, setSyncedBefore] = useState(null);
  useEffect(() => {
    getMeta('since').then((v) => setSyncedBefore(!!v));
  }, [syncState.lastSync]);
  const firstSync =
    syncedBefore || syncState.lastSync
      ? 'done'
      : ['error', 'offline', 'unreachable'].includes(syncState.status) || syncSummary.kind === 'offline'
        ? 'failed'
        : 'loading';
  const pinned = archiveView ? [] : filtered.filter((n) => n.pinned);
  const others = archiveView ? filtered : filtered.filter((n) => !n.pinned);

  const newNote = async (fromTemplate) => {
    const base = fromTemplate ? { title: fromTemplate.title, content: fromTemplate.content, tags: fromTemplate.tags || [], color: fromTemplate.color || null } : {};
    const n = await createNote({ ...base, ...(tag ? { tags: addLabel(base.tags || [], tag) } : {}) });
    // The FAB expands into the new note (a template's note grows from the page instead).
    motionNav.openNote(n, { search: location.search, state: { isNew: true }, from: !base.content ? fabRef.current : undefined });
  };

  // Phones: the card grows into the editor. Wide screens: the note opens beside the list, keeping its label or view.
  const open = (n) => motionNav.openNote(n, { search: location.search });
  const searchRef = useRef(null);
  useBackToClose(!!q || hasFilters(filters), () => {
    setQ('');
    setFilters(NO_FILTERS);
    searchRef.current?.blur();
  });
  useEffect(() => {
    const onSearch = () => requestAnimationFrame(() => searchRef.current?.focus());
    if (new URLSearchParams(location.search).get('search') === '1') onSearch();
    window.addEventListener('notes:search', onSearch);
    return () => window.removeEventListener('notes:search', onSearch);
  }, []);

  const onSwipe = async (n, action) => {
    if (action === 'archive') {
      const archived = !n.archived;
      await updateNote(n.id, { archived, pinned: archived ? false : n.pinned });
      toast(archived ? t('Archived') : t('Moved back to notes'), {
        label: t('Undo'),
        onClick: () => updateNote(n.id, { archived: n.archived, pinned: n.pinned }),
      });
    } else if (action === 'trash') {
      await deleteNote(n.id);
      toast(t('Moved to trash'), { label: t('Undo'), onClick: () => restoreNote(n.id) });
    } else {
      if (archiveView) return;
      await updateNote(n.id, { pinned: !n.pinned });
      toast(n.pinned ? t('Unpinned') : t('Pinned', { ctx: 'done' }), { label: t('Undo'), onClick: () => updateNote(n.id, { pinned: n.pinned }) });
    }
  };

  // Pin, archive, colour and labels are each person's own, so shared notes take part too (trash skips them).
  const selNotes = () => filtered.filter((n) => selected.has(n.id));
  // `say(count)` is what the toast says afterwards.
  const bulk = async (say, fn, undo) => {
    const list = selNotes();
    const before = list.map((n) => ({ ...n }));
    for (const n of list) await fn(n);
    clearSel();
    toast(say(list.length), undo && { label: t('Undo'), onClick: () => before.forEach((b) => undo(b)) });
  };
  const allPinned = selecting && selNotes().every((n) => n.pinned);
  // Labels can be published as a public notebook.
  const [notebookOpen, setNotebookOpen] = useState(false);
  const canPublish = moduleOn(user, 'notebooks');
  const notebooks = useLoad(!!tag && online && canPublish, () => Api.notebooks().then((r) => r.notebooks || []), [tag], { keepData: false });
  const published = tag && online && notebooks.data && !notebooks.error ? notebooks.data.some((n) => labelKey(n.label) === labelKey(tag)) : null;
  const refreshNotebooks = notebooks.reload;
  // On phones and in the narrow list pane the globe moves into the sort menu so search keeps its room.
  const narrow = useMediaQuery('(max-width:599px)') || pane;
  const publishLabel = published ? t('Public notebook') : t('Publish as notebook');
  const sortLabel = tag && canPublish && narrow ? t('Sort and publish') : t('Sort');
  const sortButton = (
    <>
      {tag && canPublish && !narrow && (
        <Tooltip title={publishLabel}>
          <IconButton color={published ? 'primary' : 'inherit'} aria-label={publishLabel} onClick={() => setNotebookOpen(true)}>
            <PublicOutlined />
          </IconButton>
        </Tooltip>
      )}
      <NotebookDialog open={notebookOpen} onClose={() => setNotebookOpen(false)} label={tag} onChanged={refreshNotebooks} />
      <Tooltip title={sortLabel}>
        <IconButton color="inherit" aria-label={sortLabel} onClick={(e) => setSortEl(e.currentTarget)}>
          <SortIcon />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={sortEl} open={!!sortEl} onClose={() => setSortEl(null)}>
        {[
          ['updated', t('Last edited')],
          ['created', t('Date created')],
          ['title', t('Title A to Z')],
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
        {tag && canPublish && narrow && <Divider />}
        {tag && canPublish && narrow && (
          <MenuItem
            onClick={() => {
              setSortEl(null);
              setNotebookOpen(true);
            }}
          >
            <ListItemIcon>
              <PublicOutlined fontSize="small" color={published ? 'primary' : 'inherit'} />
            </ListItemIcon>
            {publishLabel}
          </MenuItem>
        )}
      </Menu>
    </>
  );

  // The same functions go to every card, so memoised cards skip re-rendering; they call the latest
  // handlers through a ref.
  const latestActions = useRef(null);
  useLayoutEffect(() => {
    latestActions.current = {
      click: (n) => (selecting ? toggleSel(n.id) : open(n)),
      longPress: (n) => addSel(n.id),
      swipe: (action, n) => onSwipe(n, action),
      toggleTask: (offset, n) => updateNote(n.id, (now) => (now.content === n.content ? { content: toggleTask(n.content, offset) } : null)),
    };
  });
  const cardActions = useMemo(
    () => ({
      click: (n) => latestActions.current.click(n),
      longPress: (n) => latestActions.current.longPress(n),
      swipe: (a, n) => latestActions.current.swipe(a, n),
      toggleTask: (o, n) => latestActions.current.toggleTask(o, n),
    }),
    [],
  );
  const [tickedToBottom] = usePref('tickedToBottom');

  // Cards read in rows (newest across the top) and arrive in batches: the first screenful at once,
  // the rest while the browser is idle (see Masonry).
  const sm = useMediaQuery((t) => t.breakpoints.up('sm'));
  const md = useMediaQuery((t) => t.breakpoints.up('md'));
  // Where opening a note narrows the list (side by side), cards always render; see Masonry.
  const wide = useMediaQuery(SPLIT_QUERY);
  const columns = pane ? 1 : md ? 4 : sm ? 3 : 2;
  const activeIndex = !activeId ? -1 : pinned.some((n) => n.id === activeId) ? pinned.findIndex((n) => n.id === activeId) : pinned.length + others.findIndex((n) => n.id === activeId);
  const [shown, gridRef] = useProgressiveCount(pinned.length + others.length, { atLeast: activeIndex });
  const renderCard = (n) => (
    <NoteCard
      key={n.id}
      note={n}
      q={sq.trim()}
      archiveView={archiveView}
      openLabel={tag}
      selected={selected.has(n.id)}
      active={activeId === n.id}
      tickedToBottom={tickedToBottom}
      onLongPress={cardActions.longPress}
      onClick={cardActions.click}
      onSwipe={cardActions.swipe}
      onToggleTask={cardActions.toggleTask}
    />
  );
  // `start`: where this grid's notes begin in pinned + others, so batches count across both.
  const grid = (list, start = 0) => {
    const items = list.slice(0, Math.max(0, shown - start));
    return items.length ? <Masonry items={items} start={start} columns={columns} estimate={estimateCard} renderItem={renderCard} skipOffscreen={!wide} /> : null;
  };

  // The contextual bar fades in over the search bar (Material 3 contextual top app bar). It covers
  // the search bar instead of replacing it, so the list doesn't move, and stays mounted once used so
  // it can fade out too; while fading out it keeps the last count.
  const [selBar, setSelBar] = useState({ selecting, used: false, count: 0 });
  if (selBar.selecting !== selecting || (selecting && selBar.count !== selected.size))
    setSelBar({ selecting, used: selBar.used || selecting, count: selecting ? selected.size : selBar.count });
  const selectScope = useSelectScope(selecting, selected, shown);
  const tipEnter = useEnterClass('anim-fade-in');
  const selectionBar = selBar.used && (
    <Box
      role="toolbar"
      aria-label={t('Selected notes')}
      inert={!selecting}
      className="anim-fade-in"
      sx={{
        position: 'absolute',
        inset: 0,
        zIndex: 1,
        display: 'flex',
        alignItems: 'center',
        pt: 'env(safe-area-inset-top)',
        bgcolor: 'primaryContainer.main',
        color: 'primaryContainer.contrastText',
        opacity: selecting ? 1 : 0,
        visibility: selecting ? 'visible' : 'hidden',
        transition: transition(['opacity', 'visibility'], DUR.short4, EASE.linear),
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      <Toolbar sx={{ flex: 1, minWidth: 0 }}>
        <IconButton edge="start" color="inherit" aria-label={t('Clear selection')} onClick={clearSel}>
          <Close />
        </IconButton>
        <Typography variant="h6" noWrap sx={{ flex: 1, minWidth: 0, ml: 1 }}>
          {txn(selBar.count, '{n} <w>selected</w>', '{n} <w>selected</w>', {
            w: (c) => (
              <Box component="span" sx={{ '@media (max-width:359px)': { display: 'none' }, '#list-pane &': { display: 'none' } }}>
                {c}
              </Box>
            ),
          })}
        </Typography>
        {!archiveView && (
          <Tooltip title={allPinned ? t('Unpin') : t('Pin')}>
            <IconButton
              color="inherit"
              aria-label={allPinned ? t('Unpin selected') : t('Pin selected')}
              onClick={() =>
                bulk(
                  (count) => (allPinned ? tn(count, 'Unpinned {n} note', 'Unpinned {n} notes') : tn(count, 'Pinned {n} note', 'Pinned {n} notes')),
                  (n) => updateNote(n.id, { pinned: !allPinned }),
                  (b) => updateNote(b.id, { pinned: b.pinned }),
                )
              }
            >
              {allPinned ? <PushPinOutlined /> : <PushPin />}
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={archiveView ? t('Unarchive') : t('Archive')}>
          <IconButton
            color="inherit"
            aria-label={archiveView ? t('Unarchive selected') : t('Archive selected')}
            onClick={() =>
              bulk(
                (count) => (archiveView ? tn(count, 'Unarchived {n} note', 'Unarchived {n} notes') : tn(count, 'Archived {n} note', 'Archived {n} notes')),
                (n) => updateNote(n.id, { archived: !archiveView, pinned: archiveView ? n.pinned : false }),
                (b) => updateNote(b.id, { archived: b.archived, pinned: b.pinned }),
              )
            }
          >
            {archiveView ? <UnarchiveOutlined /> : <ArchiveOutlined />}
          </IconButton>
        </Tooltip>
        <Tooltip title={t('Move to trash')}>
          <IconButton
            color="inherit"
            aria-label={t('Delete selected')}
            onClick={() =>
              bulk(
                (count) => tn(count, 'Moved to trash {n} note', 'Moved to trash {n} notes'),
                (n) => (n.permission && n.permission !== 'owner' ? null : deleteNote(n.id)),
                (b) => restoreNote(b.id),
              )
            }
          >
            <DeleteOutlined />
          </IconButton>
        </Tooltip>
        <IconButton color="inherit" edge="end" aria-label={t('More actions')} onClick={(e) => setMenuEl(e.currentTarget)}>
          <MoreVert />
        </IconButton>
        <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
          <MenuItem onClick={() => { setMenuEl(null); setBulkDialog('color'); }}>
            <ListItemIcon><PaletteOutlined /></ListItemIcon>
            {t('Colour')}
          </MenuItem>
          <MenuItem onClick={() => { setMenuEl(null); setBulkDialog('label'); }}>
            <ListItemIcon><LabelOutlined /></ListItemIcon>
            {t('Add labels')}
          </MenuItem>
          <MenuItem onClick={() => { setMenuEl(null); setSelected(new Set(filtered.map((n) => n.id))); }}>
            <ListItemIcon><SelectAll /></ListItemIcon>
            {t('Select all')}
          </MenuItem>
        </Menu>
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
              sortButton={sortButton}
              user={user}
              onAvatar={(page) => nav(page ? `/settings?page=${page}` : '/settings')}
              title={mainView ? null : { label: tag ? tag.split('/').join(' › ') : heading, short: tag ? tag.split('/').pop() : sharedView ? t('Shared', { ctx: 'place' }) : heading, icon: tag ? <LabelOutlined /> : viewIcon, view: !tag }}
              onClearTitle={() => navTransition('fade', () => nav('/'))}
              onFocusChange={setSearchFocus}
              overlay={selectionBar}
              covered={selecting}
            />
      }
    >
      <ColorDialog
        open={bulkDialog === 'color'}
        value={null}
        colors={NOTE_COLORS}
        mode={theme.palette.mode}
        onClose={() => setBulkDialog(null)}
        onSave={(color) => {
          setBulkDialog(null);
          bulk(
            (count) => tn(count, 'Coloured {n} note', 'Coloured {n} notes'),
            (n) => updateNote(n.id, { color }),
            (b) => updateNote(b.id, { color: b.color }),
          );
        }}
      />
      <LabelsDialog
        open={bulkDialog === 'label'}
        note={null}
        onClose={() => setBulkDialog(null)}
        onSave={({ tags }) => {
          setBulkDialog(null);
          if (!tags.length) return;
          bulk(
            (count) => tn(count, 'Labelled {n} note', 'Labelled {n} notes'),
            (n) => updateNote(n.id, { tags: tags.reduce((acc, t) => addLabel(acc, t), n.tags || []) }),
            (b) => updateNote(b.id, { tags: b.tags }),
          );
        }}
      />
      {/* Room below the last card for the + button (64px, 20px from the edge) and the home indicator. */}
      <Box {...selectScope} sx={{ p: 1.5, pb: rail || archiveView || sharedView ? 4 : 'calc(112px + env(safe-area-inset-bottom))', maxWidth: 1200, mx: 'auto' }}>
        {showFilters && (
          <SearchFilters value={filters} onChange={setFilters} tree={filterTree} labelColors={prefs.colors} labelSort={prefs.sort} count={filtered.length} onMenu={setFilterMenu} hideLabel={!!tag} />
        )}
        {!tipSeen && mainView && !sq && !selecting && !showFilters && filtered.length >= 3 && (
          <Card
            variant="outlined"
            role="note"
            className={tipEnter}
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5, pl: 2, pr: 1, py: 1, borderRadius: '16px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', borderColor: 'transparent' }}
          >
            <TouchAppOutlined />
            <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
              {window.matchMedia('(pointer: coarse)').matches
                ? t('Long-press a note to select it, then pin, archive or label several at once.')
                : t('Right-click a note to select it, then pin, archive or label several at once.')}
            </Typography>
            <Button color="inherit" onClick={dismissTip} sx={{ flexShrink: 0, fontWeight: 600 }}>
              {t('Got it')}
            </Button>
          </Card>
        )}
        {notes && total > 0 && filtered.length === 0 && !sq && hasFilters(filters) && (
          <Typography color="text.secondary" align="center" sx={{ mt: 8 }}>
            {t('No notes match these filters.')}{' '}
            <Button size="small" onClick={() => setFilters(NO_FILTERS)}>
              {t('Clear filters')}
            </Button>
          </Typography>
        )}
        {notes && total > 0 && filtered.length === 0 && !sq && !hasFilters(filters) && (
          <Typography color="text.secondary" align="center" sx={{ mt: 8 }}>
            {reminders
              ? t('No notes with reminders.')
              : archiveView
                ? t('Nothing archived. Swipe a note left to archive it.')
                : sharedView
                  ? t('Nobody has shared a note with you yet.')
                  : t('No notes here yet.')}
          </Typography>
        )}
        {(!notes || (total === 0 && firstSync === 'loading')) && <SkeletonGrid />}
        {notes && total === 0 && firstSync === 'failed' && (
          <Stack spacing={1} role="alert" sx={{ alignItems: 'center', textAlign: 'center', mt: 12, px: 2, color: 'text.secondary' }}>
            <CloudOffOutlined sx={{ fontSize: 72, color: 'text.disabled' }} />
            <Typography variant="h6" color="text.primary">
              {t("Couldn't load your notes")}
            </Typography>
            <Typography variant="body2" sx={{ maxWidth: 360 }}>
              {!online
                ? t("You're offline. Your notes will appear here once you're back online.")
                : syncSummary.kind === 'error'
                  ? t('Something went wrong on the server. Your notes are safe there and will appear once it recovers.')
                  : t("Can't connect to the server right now. Your notes are safe there and will appear once it answers.")}
            </Typography>
            {online && syncSummary.detail && <ErrorDetails text={syncSummary.detail} />}
            <Button variant="contained" startIcon={<Refresh />} onClick={() => sync()} sx={{ mt: 1 }}>
              {t('Retry')}
            </Button>
          </Stack>
        )}
        {notes && total === 0 && firstSync === 'done' && (
          <Stack spacing={1} sx={{ alignItems: 'center', mt: 12, color: 'text.secondary' }}>
            <StickyNote2Outlined sx={{ fontSize: 72, color: 'primary.main' }} />
            <Typography variant="h6">{t('No notes yet')}</Typography>
            <Typography variant="body2">{t('Tap the + button to write your first note.')}</Typography>
          </Stack>
        )}
        {notes && total > 0 && filtered.length === 0 && sq && (
          <Typography color="text.secondary" align="center" sx={{ mt: 8 }}>
            {t('No notes match “{query}”', { query: sq })}
          </Typography>
        )}
        <div ref={gridRef}>
        {pinned.length > 0 && (
          <>
            <Typography variant="overline" color="text.secondary" sx={{ px: 1 }}>
              {t('Pinned')}
            </Typography>
            {grid(pinned)}
            {others.length > 0 && (
              <Typography variant="overline" color="text.secondary" sx={{ px: 1 }}>
                {t('Others')}
              </Typography>
            )}
          </>
        )}
        {grid(others, pinned.length)}
        </div>
      </Box>
      {!rail && !archiveView && !sharedView && <NewNoteFab fabRef={fabRef} pane={pane} away={fabHidden || selecting} onClick={() => newNote()} />}
    </Page>
  );
}

// The + button. Rendered at the end of <body> so page enter animations can't pull it away from the
// screen corner; being outside the list, it leaves by itself while the list is hidden behind a note
// (usePaused re-renders only this, not the list).
function NewNoteFab({ fabRef, pane, away, onClick }) {
  if (usePaused()) return null;
  return (
    <Portal disablePortal={pane}>
      <Fab
        ref={fabRef}
        color="primary"
        aria-label={t('New note')}
        onClick={onClick}
        sx={{
          position: pane ? 'sticky' : 'fixed',
          ...(pane ? { float: 'right', mr: 2.5, mb: 2.5, bottom: 20 } : { right: 20, bottom: 'calc(20px + env(safe-area-inset-bottom))' }),
          width: 64,
          height: 64,
          transform: away ? 'translateY(calc(100% + 40px)) scale(0.6)' : 'none',
          opacity: away ? 0 : 1,
          transition: `${transition('transform', DUR.medium1, EASE.emphasized)}, ${transition('opacity', DUR.short4, EASE.linear)}`,
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
      >
        <Add fontSize="large" />
      </Fab>
    </Portal>
  );
}
