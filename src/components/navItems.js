import { createElement } from 'react';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutlined';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import { usePref } from '../prefs';
import { useLocation } from 'react-router-dom';
import { SPLIT_QUERY, useMotionNav } from '../motion';
import { useMediaQuery } from '@mui/material';
import { addLabel, createNote, labelKey } from '../notes';
import { keepKeys, keepKeysFor } from '../pages/note/keepKeys';
import { MODULE_NAV } from '../modules';
import { moduleOn } from '../modules/state';
import { customNav } from '../modules/custom/info';
import { commas, msg, t } from '../i18n';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';

// Every place you can go, in one list. The rail, the expanded menu and the phone menu all read
// from here. Core places are listed below; modules (src/modules/) add theirs in their manifest.
// `order` sets the place in the list. `group` places it in the menu: 'main' at the top, then the
// labels tree, then 'more' and 'app'. `short` is the rail caption when the full label is too long.
// `count` names what its badge counts: notes in the trash, or what people asked an admin for.
// `also` lists other paths that count as this place, and `prefix` makes every path under `to` count.
// The Labels entry has no route: on the rail it opens the labels panel, in the menu it is the tree.
// Whoever shows `label` or `short` puts it through t().
const CORE_NAV = [
  { id: 'notes', to: '/', label: msg('Notes'), Icon: NotesOutlined, group: 'main', order: 10 },
  { id: 'labels', to: null, label: msg('Labels'), Icon: LabelOutlined, group: 'labels', order: 50 },
  { id: 'shared', to: '/?view=shared', label: msg('Shared with me'), short: msg('Shared', 'place'), Icon: PeopleOutline, group: 'more', order: 60 },
  { id: 'archive', to: '/?view=archive', label: msg('Archive', 'place'), Icon: ArchiveOutlined, group: 'more', order: 90 },
  { id: 'trash', to: '/trash', label: msg('Trash'), Icon: DeleteOutlined, group: 'more', order: 100, count: 'trash' },
  { id: 'admin', to: '/admin', prefix: true, label: msg('Admin', 'place'), Icon: AdminPanelSettingsOutlined, group: 'app', order: 110, admin: true, count: 'asks' },
  { id: 'settings', to: '/settings', label: msg('Settings'), Icon: SettingsOutlined, group: 'app', order: 120 },
];

export const NAV_ITEMS = [...CORE_NAV, ...MODULE_NAV].sort((a, b) => a.order - b.order);

export const navIcon = (item) => createElement(item.Icon);

// Material 3 asks for 3 to 7 rail destinations. With the menu button and the New note button
// that leaves room for 6, which still fits a laptop-height window without scrolling.
export const RAIL_DEFAULT = ['notes', 'reminders', 'tasks', 'calendar', 'labels'];
export const RAIL_MAX = 6;
// Notes is home: it always stays on the rail.
export const RAIL_FIXED = 'notes';

/** The places this user can go: admin pages for admins, and a module's places only while it is on (custom modules included). */
export const navItemsFor = (user) => {
  const items = NAV_ITEMS.filter((i) => (!i.admin || user?.is_admin) && moduleOn(user, i.module));
  // Custom modules with a page (installed by an admin, on for this person) join the "more" group.
  const custom = customNav(user, ExtensionOutlined);
  return custom.length ? [...items, ...custom].sort((a, b) => a.order - b.order) : items;
};

/** The rail's items, in menu order, as chosen in Settings (kept per device). */
export function useRailItems(user) {
  const [ids, setIds] = usePref('railItems');
  const chosen = Array.isArray(ids) ? ids : RAIL_DEFAULT;
  const items = navItemsFor(user).filter((i) => i.id === RAIL_FIXED || chosen.includes(i.id)).slice(0, RAIL_MAX);
  return [items, (next) => setIds(next)];
}

/** One line for Settings: what the rail shows now. */
export const railSummary = (items) => commas(items.map((i) => t(i.short || i.label)));

/** Whether `item` (a nav item) is the place the app is showing now. */
export function isHere(loc, item) {
  if (!item.to) return false;
  const [path, query = ''] = item.to.split('?');
  // An open note (two-pane layout) keeps the list it was opened from highlighted.
  const pathname = loc.pathname.startsWith('/note/') ? '/' : loc.pathname;
  const samePath = path === pathname || item.also?.includes(pathname) || (item.prefix && pathname.startsWith(`${path}/`));
  if (!samePath) return false;
  const want = new URLSearchParams(query);
  const have = new URLSearchParams(loc.search);
  for (const k of ['view', 'tag']) {
    if (labelKey(want.get(k)) !== labelKey(have.get(k))) return false;
  }
  return true;
}

/** New note, from the rail, the menu, the + button (`from`: it grows into the note) or a key. Inside a label it starts with that label. */
export function useNewNote() {
  const loc = useLocation();
  const wide = useMediaQuery(SPLIT_QUERY);
  const { openNote } = useMotionNav();
  return async ({ from } = {}) => {
    const tag = new URLSearchParams(loc.search).get('tag');
    const typed = keepKeys(); // (the first letters would be lost, and an N would make one more note)
    const n = await createNote(tag ? { tags: addLabel([], tag) } : {}).catch((e) => {
      typed();
      throw e;
    });
    keepKeysFor(n.id, typed);
    // Two-pane layout: keep the list's view or label beside the new note.
    const keep = wide && (loc.pathname === '/' || loc.pathname.startsWith('/note/')) ? loc.search : '';
    openNote(n, { search: keep, from, state: { isNew: true } });
  };
}
