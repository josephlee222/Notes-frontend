// Custom modules (phase 4): what the app knows about them comes from the server, in `user.modules`
// entries that carry a `custom` object (name, version, base URL, entry, icon, permissions, slots,
// network, and `granted`: what this person agreed to). This file is part of the start-up code (the
// rail and menu list custom pages), so it stays small: no MUI, no page code (what a module asks for, in words, is in
// words.js).
import { createElement } from 'react';
import { aside, language, localized, t } from '../../i18n';

// What the server sends about a module -> [the app's language, the same with its texts in that language]. So it stays one
// object while nothing changes, as the components that draw a module's frame need it.
const said = new WeakMap();
function inAppLanguage(info) {
  const known = said.get(info);
  if (known?.[0] === language()) return known[1];
  const name = localized(info, 'name');
  // (A title that is the module's name, or the one the server gives to a block without a title, goes with the name.)
  const titles = { __proto__: null, [info.name]: name, [`${info.name} block`]: t('{name} block', { name }) };
  const slots = (info.slots || []).map((slot) => ({
    ...slot,
    title: localized(slot, 'title', titles[slot.title] || slot.title),
    written: slot.title, // as module.json has it: what the slot is known by, also to the module itself
    template: localized(slot, 'template'),
  }));
  const out = { ...info, name, summary: localized(info, 'summary'), slots };
  said.set(info, [language(), out]);
  return out;
}

/**
 * An entry of the modules list (the person's or the admin's) with the texts of a custom module in the app's language, which
 * its module.json may bring (name_localized and so on). Whatever shows a custom module gets it from here or from the
 * functions below; what is kept and sent stays as the server wrote it.
 */
export function translated(m) {
  if (!m?.custom) return m;
  const custom = inAppLanguage(m.custom);
  return { ...m, name: custom.name, custom };
}

/** Installed custom modules that are on for this person, with their info. */
export const customModules = (user) => (user?.modules || []).filter((m) => m.custom && m.enabled).map(translated);

/** A custom module's entry in the modules list, or null. */
export const customEntry = (user, id) => translated((user?.modules || []).find((m) => m.id === id && m.custom)) || null;

/** Who made or changed a note, as the server writes it: an AI app, or "Kanban (module)" (app/modules/custom/rpc.py). */
export function madeBy(source, user) {
  const name = /^(.+) \(module\)$/.exec(source)?.[1];
  return name ? aside(translated(user?.modules?.find((m) => m.custom?.name === name))?.name || name, t('module')) : source;
}

/** The module's page slot, or null. */
export const pageSlot = (info) => info?.slots?.find((s) => s.type === 'page') || null;

// Without a prototype (`__proto__: null`), here and in the tables below: the words looked up are ones people and
// modules write, and in a plain object "constructor" finds something that isn't an entry.
const NO_RENDERERS = Object.freeze({ __proto__: null });
/**
 * { language: { id, info, slot } } for the fenced code languages this person's modules draw themselves. When two
 * modules claim one language, the first by name gets it.
 */
export function codeRenderers(user) {
  let out = null;
  for (const m of customModules(user)) {
    for (const slot of m.custom.slots || []) {
      if (slot.type !== 'codeblock' || !m.custom.base) continue;
      out ||= Object.create(null);
      out[slot.language] ||= { id: m.id, info: m.custom, slot };
    }
  }
  return out || NO_RENDERERS;
}

/**
 * What modules add to a note's menu: side panels and actions, as [{ key, type, id, info, slot, label }]. Two
 * entries with the same title get their module's name too.
 */
export function noteMenuItems(user) {
  const items = customModules(user).flatMap((m) =>
    (m.custom.slots || [])
      .filter((s) => m.custom.base && (s.type === 'panel' || s.type === 'note_action'))
      .map((slot) => ({ key: `module:${m.id}:${slot.type}:${slot.written}`, type: slot.type, id: m.id, info: m.custom, slot, label: slot.title })),
  );
  const count = (label) => items.filter((i) => i.slot.title === label).length;
  return items.map((i) => (count(i.label) > 1 ? { ...i, label: aside(i.label, i.info.name) } : i));
}

/** Permissions the module's version asks for that this person hasn't agreed to yet. */
export const missingConsent = (info) => (info?.permissions || []).filter((p) => !(info.granted || []).includes(p));

/** The page's address in the app. */
export const modulePath = (id) => `/m/${id}`;

// One icon component per module and icon address, so the rail keeps the same component between renders.
const icons = new Map();

/**
 * The module's icon as a component that fits in with MUI icons (1em by 1em at 1.5rem, `sx.fontSize`
 * and `fontSize="small"` honoured). An .svg is drawn as a mask in the current text colour, so it
 * follows the rail's selected and hover colours like the built-in icons; a .png is shown as it is.
 */
export function iconFor(info, Fallback) {
  const src = info?.icon && info.base ? info.base + info.icon : null;
  if (!src) return Fallback;
  if (!icons.has(src)) {
    const mask = src.endsWith('.svg');
    const Icon = ({ sx, fontSize, className, style }) =>
      createElement('span', {
        'aria-hidden': true,
        className,
        style: {
          display: 'inline-block',
          flex: 'none',
          width: '1em',
          height: '1em',
          fontSize: sx?.fontSize || (fontSize === 'small' ? '1.25rem' : fontSize === 'large' ? '2.1875rem' : '1.5rem'),
          ...(mask
            ? { backgroundColor: 'currentColor', mask: `url("${src}") center / contain no-repeat`, WebkitMask: `url("${src}") center / contain no-repeat` }
            : { background: `url("${src}") center / contain no-repeat`, borderRadius: '22%' }),
          ...style,
        },
      });
    Icon.displayName = 'CustomModuleIcon';
    icons.set(src, Icon);
  }
  return icons.get(src);
}

/** The module's icon as an element (for pages: the same as rendering iconFor's component). */
export const CustomIcon = ({ info, fallback, ...props }) => createElement(iconFor(info, fallback), props);

/** Rail and menu items for the custom modules that have a page and are on (see navItems.js). */
export function customNav(user, Fallback) {
  return customModules(user)
    .map((m) => [m, pageSlot(m.custom)])
    .filter(([, slot]) => slot)
    .map(([m, slot], i) => ({
      id: `m:${m.id}`,
      to: modulePath(m.id),
      prefix: true,
      label: slot.title || m.custom.name,
      Icon: iconFor(m.custom, Fallback),
      group: 'more',
      // After the built-in places of the "more" group (Shared 60, Archive 90), before Trash (100).
      order: 95 + i / 100,
      module: m.id,
      custom: true,
    }));
}
