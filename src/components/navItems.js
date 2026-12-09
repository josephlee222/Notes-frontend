import { createElement } from 'react';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutlined';
import HubOutlined from '@mui/icons-material/HubOutlined';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import { usePref } from '../prefs';
import { useLocation } from 'react-router-dom';
import { SPLIT_QUERY, useMotionNav } from '../motion';
import { useMediaQuery } from '@mui/material';
import { addLabel, createNote, labelKey } from '../notes';

// Every place you can go, in one list. The rail, the expanded menu and the phone menu all read
// from here, so a new page is one entry. `group` places it in the menu: 'main' at the top, then the
// labels tree, then 'more' and 'app'. `short` is the rail caption when the full label is too long.
// The Labels entry has no route: on the rail it opens the labels panel, in the menu it is the tree.
export const NAV_ITEMS = [
  { id: 'notes', to: '/', label: 'Notes', Icon: NotesOutlined, group: 'main' },
  { id: 'reminders', to: '/?view=reminders', label: 'Reminders', Icon: AlarmOutlined, group: 'main' },
  { id: 'tasks', to: '/tasks', label: 'Tasks', Icon: TaskAltRounded, group: 'main' },
  { id: 'calendar', to: '/calendar', label: 'Calendar', Icon: CalendarMonthOutlined, group: 'main' },
  { id: 'labels', to: null, label: 'Labels', Icon: LabelOutlined, group: 'labels' },
  { id: 'shared', to: '/?view=shared', label: 'Shared with me', short: 'Shared', Icon: PeopleOutline, group: 'more' },
  { id: 'graph', to: '/graph', label: 'Graph', Icon: HubOutlined, group: 'more' },
  { id: 'templates', to: '/templates', label: 'Templates', Icon: DashboardCustomizeOutlined, group: 'more' },
  { id: 'archive', to: '/?view=archive', label: 'Archive', Icon: ArchiveOutlined, group: 'more' },
  { id: 'trash', to: '/trash', label: 'Trash', Icon: DeleteOutlined, group: 'more', count: 'trash' },
  { id: 'admin', to: '/admin', label: 'Admin', Icon: AdminPanelSettingsOutlined, group: 'app', admin: true },
  { id: 'settings', to: '/settings', label: 'Settings', Icon: SettingsOutlined, group: 'app' },
];

export const navIcon = (item) => createElement(item.Icon);

// Material 3 asks for 3 to 7 rail destinations. With the menu button and the New note button
// that leaves room for 6, which still fits a laptop-height window without scrolling.
export const RAIL_DEFAULT = ['notes', 'reminders', 'tasks', 'calendar', 'labels'];
export const RAIL_MAX = 6;
// Notes is home: it always stays on the rail.
export const RAIL_FIXED = 'notes';

export const navItemsFor = (user) => NAV_ITEMS.filter((i) => !i.admin || user?.is_admin);

/** The rail's items, in menu order, as chosen in Settings (kept per device). */
export function useRailItems(user) {
  const [ids, setIds] = usePref('railItems');
  const chosen = Array.isArray(ids) ? ids : RAIL_DEFAULT;
  const items = navItemsFor(user).filter((i) => i.id === RAIL_FIXED || chosen.includes(i.id)).slice(0, RAIL_MAX);
  return [items, (next) => setIds(next)];
}

/** One line for Settings: what the rail shows now. */
export const railSummary = (items) => items.map((i) => i.short || i.label).join(', ');

export function isHere(loc, to) {
  if (!to) return false;
  const [path, query = ''] = to.split('?');
  // An open note (two-pane layout) keeps the list it was opened from highlighted.
  const pathname = loc.pathname.startsWith('/note/') ? '/' : loc.pathname;
  if (path !== pathname && !(path === '/admin' && pathname.startsWith('/admin')) && !(path === '/templates' && pathname === '/marketplace')) return false;
  const want = new URLSearchParams(query);
  const have = new URLSearchParams(loc.search);
  for (const k of ['view', 'tag']) {
    if (labelKey(want.get(k)) !== labelKey(have.get(k))) return false;
  }
  return true;
}

/** New note, from the rail or the menu. Inside a label it starts with that label. */
export function useNewNote() {
  const loc = useLocation();
  const wide = useMediaQuery(SPLIT_QUERY);
  const { openNote } = useMotionNav();
  return async () => {
    const tag = new URLSearchParams(loc.search).get('tag');
    const n = await createNote(tag ? { tags: addLabel([], tag) } : {});
    // Two-pane layout: keep the list's view or label beside the new note.
    const keep = wide && (loc.pathname === '/' || loc.pathname.startsWith('/note/')) ? loc.search : '';
    openNote(n, { search: keep, state: { isNew: true } });
  };
}
