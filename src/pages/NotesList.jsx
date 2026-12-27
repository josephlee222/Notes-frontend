import { Suspense, useContext, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePref } from '../prefs';
import { Box, Button, Card, Divider, Fab, IconButton, ListItemIcon, Menu, MenuItem, Portal, Toolbar, Tooltip, Typography, useMediaQuery } from '@mui/material';
import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import TouchAppOutlined from '@mui/icons-material/TouchAppOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import { lazyDialog } from '../lazyDialog';
import { lazyPart } from '../lazyPart';
import ErrorBoundary from '../components/ErrorBoundary';
import PushPin from '@mui/icons-material/PushPin';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import { DUR, EASE, Glide, GLIDE_BOX, navTransition, scrollerOf, SPLIT_QUERY, transition, useEnterClass, useMotionNav, useTransitionHold } from '../motion';
import { useShell } from '../components/shell';
import { addLabel, hasLabel, labelKey, NOTE_COLORS, toTrash, untouched, updateNote, updateNotes } from '../notes';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSyncSummary } from '../components/syncSummary';
import { NotesPausedContext, useNotes, useOnline, usePaused, useSyncState } from '../hooks';
import { getMeta } from '../db';
import { compareText, sentences, t, tn, txn } from '../i18n';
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
import { CARDS_MAX, useColumns, useProgressiveCount } from '../components/masonryLayout';
import { useServerTold } from '../labels';
import { useKeptLabel, useLabelNow } from '../labelNow';
import Page from '../components/Page';
import PageHeading from '../components/PageHeading';
import { useNewNote } from '../components/navItems';
import { hasFilters, inReminders, matchesFilters, NO_FILTERS } from '../components/noteFilters';
import { useAuth } from '../AuthContext';
import { moduleOn } from '../modules/state';
import { toggleTask } from '../markdown/text';
import { useBackToClose } from '../backstack';
import { wentBack } from '../trail';
import { clearSearch, placeOf, setSearch, useSearch } from '../searchState';
import { Api } from '../api';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import SelectAll from '@mui/icons-material/SelectAll';
// The filters under the search field: fetched as soon as the list is up (below), so they are here before anybody searches.
const SearchFilters = lazyPart(() => import('../components/SearchFilters'));
if (/[?&]search=1/.test(location.search)) SearchFilters.preload().catch(() => {});
// Bulk colour and labels, and publishing a label: fetched when first opened.
const NotebookDialog = lazyDialog(() => import('../modules/notebooks/NotebookDialog'));
const LabelsDialog = lazyDialog(() => import('../components/NoteDialogs').then((m) => ({ default: m.LabelsDialog })));
const ColorDialog = lazyDialog(() => import('../components/MediaDialogs').then((m) => ({ default: m.ColorDialog })));
import { useLoad, useResetOn } from '../useReset';
import NoteCard from '../components/NoteCard';
import { useSelectScope } from '../components/selectScope';
import { MOUSE } from '../overlayScrollbars';
import { estimateCard, readySearch, searchNotes } from '../components/noteCardParts';
import { ErrorDetails, SearchHeader, SkeletonGrid } from './notes/SearchHeader';
import { useSearchFocus } from './notes/searchFocus';
import { useHideOnScroll } from './notes/useHideOnScroll';
import { atEnd } from '../components/edges';
import EmptyState from '../components/EmptyState';
import EmptyView from './notes/EmptyView';
import ReminderGroups from './notes/ReminderGroups';
import { useReminderGroups } from './notes/reminders';
import { useKeepFocus } from './notes/useKeepFocus';
import { useLatest, useToday } from '../useLatest';
import { isEscape } from '../keys';

export default function NotesList({ pane = false, activeId = null }) {
  const notes = useNotes();
  // Coming back from a note, the card it shrinks into must be on screen before the picture is taken.
  useTransitionHold(!notes);
  const motionNav = useMotionNav();
  const { toast } = useShell();
  const fabHidden = useHideOnScroll();
  const fabRef = useRef(null);
  const nav = useNavigate();
  const [params] = useSearchParams();
  // Taking the label out of the search field leaves what is typed next to it (onClearTitle).
  const keepSearch = !!useLocation().state?.keepSearch && !wentBack();
  const place = placeOf(params);
  const { q, filters } = useSearch(place, keepSearch);
  const setQ = (q) => setSearch({ q });
  const setFilters = (filters) => setSearch({ filters });
  // Results follow the query a moment behind the field, so typing never waits for the cards to redraw.
  const later = useDeferredValue(q);
  const sq = q && later;
  const [filterMenu, setFilterMenu] = useState(false);
  const tag = useLabelNow(params.get('tag'));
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
  // What the search finds, before the label filter: its menu says how many of these each label has.
  const found = useMemo(() => {
    if (!notes) return [];
    let list = notes.filter((n) => !untouched(n));
    const s = sq.trim();
    // Search looks everywhere, including the archive. Otherwise the archive has its own view.
    if (!s) list = list.filter((n) => (reminders ? inReminders(n) : archiveView ? n.archived : !n.archived));
    if (sharedView) list = list.filter((n) => n.permission && n.permission !== 'owner');
    if (sort === 'title') list = [...list].sort((a, b) => compareText(a.title, b.title));
    else if (sort === 'created') list = [...list].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    if (tag) list = list.filter((n) => hasLabel(n, tag));
    if (reminders) list = list.filter((n) => n.reminder_at);
    const others = { ...filters, label: null };
    if (hasFilters(others)) list = list.filter((n) => matchesFilters(n, others, hasLabel));
    return s ? searchNotes(list, s) : list;
  }, [notes, sq, tag, reminders, archiveView, sharedView, sort, filters]);
  const label = useKeptLabel(filters.label);
  const filtered = useMemo(() => (label ? found.filter((n) => hasLabel(n, label)) : found), [found, label]);
  // Only what is on screen is selected: another label or view starts without a selection, and a note that left the
  // list (trashed on another device, say) isn't counted.
  const clearSel = () => setSelected((s) => (s.size ? new Set() : s));
  useResetOn([place], clearSel);
  const picked = useMemo(() => (selected.size ? filtered.filter((n) => selected.has(n.id)) : []), [filtered, selected]);
  const selecting = picked.length > 0;
  if (notes && selected.size && !selecting) clearSel();
  const [one, setOne] = useState(null); // the note whose colour or labels are being chosen; null: the selected ones
  // One-time tip about multi-select, shown once a few notes exist. (With a mouse, cards show how: see CardTools.)
  const touch = !useMediaQuery(MOUSE);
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
  useBackToClose(selecting, clearSel);

  const chosen = { ...filters, label };
  const filtering = !!sq.trim() || hasFilters(chosen);
  const searchRef = useRef(null);
  const endSearch = () => {
    clearSearch();
    searchRef.current?.blur();
  };
  const toSearch = (e) => !e.detail && searchRef.current?.focus(); // a button that goes was pressed with the keyboard
  // The filter row shows while searching: the field or the row focused, a query typed or a filter set. (Also while notes are
  // being selected then: the list would jump up under the finger.)
  const search = useSearchFocus(endSearch);
  const showFilters = filtering || filterMenu || (search.near && !selecting);

  const total = notes ? notes.filter((n) => !untouched(n)).length : 0;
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
  // Reminders go by time, whatever is pinned.
  const today = useToday();
  const days = useReminderGroups(reminders ? filtered : null, today);
  const [pinned, others] = useMemo(() => {
    if (days) return [[], days.flatMap((d) => d.notes)];
    return archiveView ? [[], filtered] : [filtered.filter((n) => n.pinned), filtered.filter((n) => !n.pinned)];
  }, [days, filtered, archiveView]);
  const cards = useMemo(() => [...pinned, ...others], [pinned, others]);
  const keepFocus = useKeepFocus(cards);
  // With the keyboard, from the bar too, which goes: on to a card that was selected.
  const leaveSel = useLatest(() => {
    keepFocus(picked[0]?.id);
    clearSel();
  });
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e) => isEscape(e) && leaveSel.current(); // (not one that drops a word in the labels window)
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selecting, leaveSel]);

  const newNote = useNewNote();

  // Phones: the card grows into the editor. Wide screens: the note opens beside the list, keeping its label or view.
  const open = (n) => motionNav.openNote(n, { search: location.search });
  useEffect(() => {
    const onSearch = () => requestAnimationFrame(() => searchRef.current?.focus());
    if (new URLSearchParams(location.search).get('search') === '1' && !wentBack()) onSearch();
    window.addEventListener('notes:search', onSearch);
    return () => {
      window.removeEventListener('notes:search', onSearch);
      // Gone for another page, not for the list that shows beside a note: the next visit starts without the search.
      if (location.pathname !== '/' && !location.pathname.startsWith('/note/')) clearSearch();
    };
  }, []);
  useEffect(() => (search.near && notes ? readySearch(notes) : undefined), [search.near, notes]);
  const loaded = !!notes;
  useEffect(() => void (loaded && SearchFilters.preload().catch(() => {})), [loaded]);

  // Changes the settings of notes (patch: see updateNotes), and says so with Undo. `say(count, kept)` is what the toast
  // says: how many were changed, and how many the patch wasn't for.
  const organise = async (list, patch, say) => {
    keepFocus(list[0]?.id);
    const { count, undo } = await updateNotes(list.map((n) => n.id), patch);
    toast(say(count, list.length - count), count > 0 && { label: t('Undo'), onClick: undo });
  };
  const inArchive = (archived) => (archived ? { archived, pinned: false } : { archived });
  const onSwipe = (n, action) => {
    if (action === 'archive') organise([n], inArchive(!n.archived), () => (n.archived ? t('Moved back to notes') : t('Archived')));
    else if (!archiveView) organise([n], { pinned: !n.pinned }, () => (n.pinned ? t('Unpinned') : t('Pinned', { ctx: 'done' })));
  };

  const reminderDone = (list) => organise(list, { reminder_at: null }, (count) => tn(count, 'Reminder cleared', '{n} reminders cleared'));
  // The buttons on a card (CardTools, and "Done" on a reminder that has passed).
  const onAction = (action, n) => {
    if (action === 'select') addSel(n.id);
    else if (action === 'done') reminderDone([n]);
    else if (action === 'trash') organise([n], toTrash, (count) => (count ? t('Moved to trash') : t('Only the owner can move a shared note to trash')));
    else if (action === 'color' || action === 'labels') {
      setOne(n);
      setBulkDialog(action);
    } else onSwipe(n, action);
  };

  // Pin, archive, colour and labels are each person's own, so shared notes take part too (trash skips them).
  const bulk = async (patch, say) => {
    clearSel(); // (at once: what is selected from here on is for the next time)
    await organise(picked, patch, say);
  };
  const trashed = (count, kept) => {
    if (!count) return t('Only the owner can move a shared note to trash');
    if (!kept) return tn(count, 'Moved {n} note to trash', 'Moved {n} notes to trash');
    return sentences(tn(count, 'Moved {n} note to trash.', 'Moved {n} notes to trash.'), tn(kept, '{n} shared note was kept.', '{n} shared notes were kept.'));
  };
  const allPinned = selecting && picked.every((n) => n.pinned);
  // Labels can be published as a public notebook.
  const [notebookOpen, setNotebookOpen] = useState(false);
  const canPublish = moduleOn(user, 'notebooks');
  const told = useServerTold();
  const notebooks = useLoad(!!tag && online && canPublish, () => Api.notebooks().then((r) => r.notebooks || []), [tag, told], { keepData: false });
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
      <Menu {...atEnd} anchorEl={sortEl} open={!!sortEl} onClose={() => setSortEl(null)}>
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
      action: onAction,
      toggleTask: (offset, n) => updateNote(n.id, (now) => (now.content === n.content ? { content: toggleTask(n.content, offset) } : null)),
    };
  });
  const cardActions = useMemo(
    () => ({
      click: (n) => latestActions.current.click(n),
      longPress: (n) => latestActions.current.longPress(n),
      swipe: (a, n) => latestActions.current.swipe(a, n),
      action: (a, n) => latestActions.current.action(a, n),
      toggleTask: (o, n) => latestActions.current.toggleTask(o, n),
    }),
    [],
  );
  const [tickedToBottom] = usePref('tickedToBottom');

  // Cards read in rows (newest across the top) and arrive in batches: the first screenful at once,
  // the rest while the browser is idle (see Masonry).
  const room = useColumns();
  const columns = pane ? 1 : room;
  // Where opening a note narrows the list (side by side), cards always render; see Masonry.
  const wide = useMediaQuery(SPLIT_QUERY);
  const activeIndex = activeId ? cards.findIndex((n) => n.id === activeId) : -1;
  // What the list is of. When that changes it is another list, and starts at the top (App puts back where it was when
  // the Back button brought it up).
  const scope = JSON.stringify([place, sq.trim(), chosen, sort, pane]);
  const [shown, gridRef, from, heightOf] = useProgressiveCount(cards.length, {
    initial: Math.max(40, columns * Math.ceil(window.innerHeight / 140)),
    atLeast: activeIndex,
    gaps: true,
    revisit: !pane,
    scope,
  });
  const lastScope = useRef(scope);
  useLayoutEffect(() => {
    if (lastScope.current === scope) return;
    lastScope.current = scope;
    scrollerOf(gridRef.current).scrollTop = 0;
  }, [scope, gridRef]);
  // Beside a note, its card is in view when the list comes up and when another note opens. Only then: a note that goes to
  // the top because someone writes in it isn't followed there.
  const inView = useRef(null);
  useLayoutEffect(() => {
    if (!pane || activeIndex < 0 || inView.current === activeId) return;
    inView.current = activeId;
    const card = gridRef.current.querySelector(`[data-masonry-index="${activeIndex}"]`);
    const body = scrollerOf(card);
    const [c, b] = [card.getBoundingClientRect(), body.getBoundingClientRect()];
    if (c.top < b.top || c.bottom > b.bottom) body.scrollTop += c.top - b.top - Math.max(0, (b.height - c.height) / 2);
  });
  const paused = useContext(NotesPausedContext);
  const renderCard = (n, props) => (
    <NoteCard
      {...props}
      key={n.id}
      note={n}
      q={sq.trim()}
      archiveView={archiveView}
      openLabel={tag}
      selected={selected.has(n.id)}
      active={activeId === n.id}
      tickedToBottom={tickedToBottom}
      today={today}
      onLongPress={cardActions.longPress}
      onClick={cardActions.click}
      onSwipe={cardActions.swipe}
      onToggleTask={cardActions.toggleTask}
      onAction={cardActions.action}
    />
  );
  // `start`: where this grid's notes begin in pinned + others, so batches count across both.
  // `props`: for each of its cards.
  const grid = (list, start = 0, props) => {
    const items = list.slice(0, Math.max(0, shown - start));
    return items.length ? <Masonry items={items} start={start} columns={columns} estimate={estimateCard} renderItem={(n) => renderCard(n, props)} skipOffscreen={!wide} from={from} heightOf={heightOf} /> : null;
  };

  // The contextual bar fades in over the search bar (Material 3 contextual top app bar). It covers
  // the search bar instead of replacing it, so the list doesn't move, and stays mounted once used so
  // it can fade out too; while fading out it keeps the last count.
  const [selBar, setSelBar] = useState({ selecting, used: false, count: 0 });
  if (selBar.selecting !== selecting || (selecting && selBar.count !== picked.length))
    setSelBar({ selecting, used: selBar.used || selecting, count: selecting ? picked.length : selBar.count });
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
        pl: 'var(--edge-l)',
        pr: 'var(--edge-r)',
        bgcolor: 'primaryContainer.main',
        color: 'primaryContainer.contrastText',
        opacity: selecting ? 1 : 0,
        visibility: selecting ? 'visible' : 'hidden',
        transition: transition(['opacity', 'visibility'], DUR.short4, EASE.linear),
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      <Toolbar sx={{ flex: 1, minWidth: 0 }}>
        <IconButton edge="start" color="inherit" aria-label={t('Clear selection')} onClick={() => leaveSel.current()}>
          <Close />
        </IconButton>
        <Typography variant="h6" component="p" noWrap sx={{ flex: 1, minWidth: 0, ml: 1 }}>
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
                bulk({ pinned: !allPinned }, (count) => (allPinned ? tn(count, 'Unpinned {n} note', 'Unpinned {n} notes') : tn(count, 'Pinned {n} note', 'Pinned {n} notes')))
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
              bulk(inArchive(!archiveView), (count) => (archiveView ? tn(count, 'Unarchived {n} note', 'Unarchived {n} notes') : tn(count, 'Archived {n} note', 'Archived {n} notes')))
            }
          >
            {archiveView ? <UnarchiveOutlined /> : <ArchiveOutlined />}
          </IconButton>
        </Tooltip>
        <Tooltip title={t('Move to trash')}>
          <IconButton
            color="inherit"
            aria-label={t('Delete selected')}
            onClick={() => bulk(toTrash, trashed)}
          >
            <DeleteOutlined />
          </IconButton>
        </Tooltip>
        <IconButton color="inherit" edge="end" aria-label={t('More actions')} onClick={(e) => setMenuEl(e.currentTarget)}>
          <MoreVert />
        </IconButton>
        <Menu {...atEnd} anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
          <MenuItem onClick={() => { setMenuEl(null); setOne(null); setBulkDialog('color'); }}>
            <ListItemIcon><PaletteOutlined /></ListItemIcon>
            {t('Colour')}
          </MenuItem>
          <MenuItem onClick={() => { setMenuEl(null); setOne(null); setBulkDialog('labels'); }}>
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
              sortButton={reminders ? null : sortButton}
              user={user}
              onAvatar={(page) => nav(page ? `/settings?page=${page}` : '/settings')}
              title={mainView ? null : { label: tag ? tag.split('/').join(' › ') : heading, short: tag ? tag.split('/').pop() : sharedView ? t('Shared', { ctx: 'place' }) : heading, icon: tag ? <LabelOutlined /> : viewIcon, view: !tag }}
              onClearTitle={() => navTransition('fade', () => nav('/', { state: { keepSearch: true } }))}
              {...search.bar}
              overlay={selectionBar}
              covered={selecting}
            />
      }
    >
      {!pane && <PageHeading>{tag ? tag.split('/').join(' › ') : heading}</PageHeading>}
      <ColorDialog
        open={bulkDialog === 'color'}
        value={one?.color || null}
        colors={NOTE_COLORS}
        mode={theme.palette.mode}
        onClose={() => setBulkDialog(null)}
        onSave={(color) => {
          setBulkDialog(null);
          if (one) organise([one], { color }, () => t('Colour changed'));
          else bulk({ color }, (count) => tn(count, 'Coloured {n} note', 'Coloured {n} notes'));
        }}
      />
      <LabelsDialog
        open={bulkDialog === 'labels'}
        note={one}
        onClose={() => setBulkDialog(null)}
        onSave={({ tags }) => {
          setBulkDialog(null);
          if (one) organise([one], { tags }, () => t('Labels changed'));
          else if (tags.length) bulk((n) => ({ tags: tags.reduce(addLabel, n.tags || []) }), (count) => tn(count, 'Labelled {n} note', 'Labelled {n} notes'));
        }}
      />
      {/* Room below the last card for the + button (64px, 20px from the edge) and the home indicator. */}
      <Box {...selectScope} sx={{ p: 1.5, pb: rail || archiveView || sharedView ? 4 : 'calc(112px + env(safe-area-inset-bottom))', maxWidth: CARDS_MAX, mx: 'auto' }}>
        {showFilters && (
          <Box {...search.chips}>
            {/* Their place, should they still be on the way: then nothing moves when they come. */}
            <ErrorBoundary fallback={() => null}>
              <Suspense fallback={<Box sx={{ height: { xs: 62, sm: 36 }, mb: 1.5, '#list-pane &': { height: 62 } }} />}>
                <SearchFilters value={chosen} onChange={setFilters} notes={notes} found={found} count={filtered.length} onMenu={setFilterMenu} hideLabel={!!tag} />
              </Suspense>
            </ErrorBoundary>
          </Box>
        )}
        {!tipSeen && touch && mainView && !sq && !selecting && !showFilters && filtered.length >= 3 && (
          <Card
            variant="outlined"
            role="note"
            className={tipEnter}
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5, pl: 2, pr: 1, py: 1, borderRadius: '16px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', borderColor: 'transparent' }}
          >
            <TouchAppOutlined />
            <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
              {t('Long-press a note to select it, then pin, archive or label several at once.')}
            </Typography>
            <Button color="inherit" onClick={dismissTip} sx={{ flexShrink: 0, fontWeight: 600 }}>
              {t('Got it')}
            </Button>
          </Card>
        )}
        {(!notes || (total === 0 && firstSync === 'loading')) && <SkeletonGrid columns={columns} />}
        {notes && total === 0 && firstSync === 'failed' && (
          <EmptyState
            role="alert"
            icon={CloudOffOutlined}
            title={t("Couldn't load your notes")}
            text={
              !online
                ? t("You're offline. Your notes will appear here once you're back online.")
                : syncSummary.kind === 'error'
                  ? t('Something went wrong on the server. Your notes are safe there and will appear once it recovers.')
                  : t("Can't connect to the server right now. Your notes are safe there and will appear once it answers.")
            }
          >
            {online && syncSummary.detail && <ErrorDetails text={syncSummary.detail} />}
            <Button variant="contained" startIcon={<Refresh />} onClick={() => sync()} sx={{ mt: 1 }}>
              {t('Retry')}
            </Button>
          </EmptyState>
        )}
        {notes && filtered.length === 0 && (total > 0 || firstSync === 'done') && (
          <EmptyView
            view={tag ? 'label' : reminders || archiveView || sharedView ? view : total ? 'archived' : 'notes'}
            query={sq.trim()}
            filters={hasFilters(chosen)}
            onClearSearch={(e) => {
              setQ('');
              toSearch(e);
            }}
            onClearFilters={(e) => {
              setFilters(NO_FILTERS);
              toSearch(e);
            }}
          />
        )}
        <Glide box={gridRef} items={cards} scope={scope} columns={columns} from={from} paused={paused} />
        <div ref={gridRef} style={GLIDE_BOX}>
        {pinned.length > 0 && (
          <>
            <Typography variant="overline" color="textSecondary" data-glide="pinned" sx={{ display: 'block', px: 1 }}>
              {t('Pinned')}
            </Typography>
            {grid(pinned)}
            {others.length > 0 && (
              <Typography variant="overline" color="textSecondary" data-glide="others" sx={{ display: 'block', px: 1 }}>
                {t('Others')}
              </Typography>
            )}
          </>
        )}
        {days ? <ReminderGroups groups={days} shown={shown} grid={grid} onDone={reminderDone} /> : grid(others, pinned.length)}
        </div>
      </Box>
      {!rail && !archiveView && !sharedView && <NewNoteFab fabRef={fabRef} pane={pane} away={fabHidden || selecting} onClick={() => newNote({ from: fabRef.current })} />}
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
        inert={away}
        sx={{
          position: pane ? 'sticky' : 'fixed',
          ...(pane ? { float: 'right', mr: 2.5, mb: 2.5, bottom: 20 } : { right: 'calc(20px + var(--edge-r))', bottom: 'calc(20px + env(safe-area-inset-bottom))' }),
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
