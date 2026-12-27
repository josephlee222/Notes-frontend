// What a module's page puts in the app bar (bar.set in the SDK). The app draws it, in its own look; all a module gives are
// words, the outlines of icons, and what is on or off. cleanBar() makes sure of that: it takes what it knows, cuts what is
// too long, and throws a plain sentence about the first thing that is of the wrong kind. Words that are missing (a note
// may have no title) are left to the app.
//
//   { rev, title?, subtitle?, depth?, menu?, menuLabel?, search?: { value, placeholder, seen }, actions?, progress?,
//     scrolled?, cover?, covers?, usedAt? }                    covers: how many menus and dialogs lie over the page
//   an action: { id, icon, label, menu?, badge?, on?, disabled?, stay? }
//   an item of a menu: { label, icon?, hint?, checked?, danger?, disabled?, stay? }, { heading } or { divider: true }
//
// `rev` comes back with every press, so the module runs what the person saw, not what has taken its place since. `seen`
// is the number of the last text from the search that the module has had: until it has seen what is being typed, its own
// `value` is behind, and the field keeps what the person typed. What is pressed: 'back' (which closes what lies over the
// page first), 'search' (with { text, n }), 'cover', 'menu/<which item>', 'action/<id>' or 'action/<id>/<which item>'.

/** The outline of an icon, as in the `d` of an SVG path. */
const PATH = /^[\d\s.,+\-eMmLlHhVvCcSsQqTtAaZz]{2,4000}$/;
const MAX_ACTIONS = 6;
const MAX_ITEMS = 300;
const MAX_LEVELS = 20;

const no = (what) => {
  throw new TypeError(`bar.set: ${what}`);
};
const text = (value, what, most = 200) => {
  if (typeof value !== 'string' || !value.trim()) no(`${what} must be a text`);
  return value.replace(/\s+/g, ' ').trim().slice(0, most);
};
const given = (value) => value != null && !(typeof value === 'string' && !value.trim());
const orNone = (value, what, most) => (given(value) ? text(value, what, most) : undefined);
const maybe = (value, what, most) => (value == null || value === '' ? undefined : text(String(value), what, most));
const icon = (value, what) => (typeof value === 'string' && PATH.test(value) ? value : no(`${what} must be the outline of an icon, like "M19 13h-6v6h-2z", in a box of 24 by 24`));
// (Array.from: a list with holes has none any more, which would otherwise go by unseen here.)
const list = (value, what, most) => (Array.isArray(value) ? Array.from(value.slice(0, most)) : no(`${what} must be a list`));
const share = (value) => (typeof value === 'number' && value >= 0 ? Math.min(1, value) : no('progress must be a number from 0 to 1'));

const item = (i) => {
  if (!i || typeof i !== 'object') no('an item of a menu must be an object');
  if (i.divider) return { divider: true };
  if (i.heading != null) return { heading: text(i.heading, 'a heading') };
  return {
    label: orNone(i.label, 'the label of an item'),
    icon: i.icon == null ? undefined : icon(i.icon, 'the icon of an item'),
    hint: maybe(i.hint, 'a hint', 40),
    checked: i.checked == null ? undefined : !!i.checked,
    danger: !!i.danger,
    disabled: !!i.disabled,
    stay: !!i.stay,
  };
};
const menu = (items) => (items == null ? undefined : list(items, 'a menu', MAX_ITEMS).map(item));

const action = (a) => {
  if (!a || typeof a !== 'object') no('an action must be an object');
  return {
    // (As it is, or a press would come back with another one.)
    id: typeof a.id === 'string' && a.id && a.id.length <= 200 ? a.id : no('the id of an action must be a text, of at most 200 characters'),
    icon: icon(a.icon, 'the icon of an action'),
    label: text(a.label, 'the label of an action'),
    menu: menu(a.menu),
    badge: a.badge > 999 ? '999+' : maybe(a.badge || '', 'a badge', 4),
    on: a.on == null ? undefined : !!a.on,
    disabled: !!a.disabled,
    stay: !!a.stay,
  };
};

/** What the app may draw of it, or an error that says what is wrong. */
export function cleanBar(what) {
  const { rev, title, subtitle, depth = 0, menuLabel, search, actions = [], progress, scrolled, cover, covers = 1, usedAt } = what || {};
  if (!Number.isInteger(rev)) no('rev must be a number');
  if (!Number.isInteger(depth) || depth < 0) no('depth must be a whole number, 0 or more');
  const over = cover === 'dim' || cover === 'clear' ? cover : undefined;
  const all = list(actions, 'actions', MAX_ACTIONS).map(action);
  if (new Set(all.map((a) => a.id)).size < all.length) no('two actions have the same id');
  return {
    rev,
    title: orNone(title, 'the title'),
    subtitle: maybe(subtitle, 'the subtitle'),
    depth: Math.min(depth, MAX_LEVELS),
    menu: menu(what.menu),
    menuLabel: maybe(menuLabel, 'the label of the menu'),
    search: search == null ? undefined : { value: typeof search.value === 'string' ? search.value.slice(0, 500) : '', placeholder: orNone(search.placeholder, 'the placeholder of the search', 80), seen: Number(search.seen) || 0 },
    actions: all,
    progress: progress == null ? undefined : share(progress),
    scrolled: !!scrolled,
    cover: over,
    covers: over && Number.isInteger(covers) && covers > 0 ? Math.min(covers, MAX_LEVELS) : over ? 1 : 0,
    usedAt: Number(usedAt) || 0,
  };
}

/** Which actions have a place of their own, and which go into "More". */
export function shareOut(actions, room) {
  return actions.length <= room ? [actions, []] : [actions.slice(0, room - 1), actions.slice(room - 1)];
}
