// Custom modules (phase 4): what the app knows about them comes from the server, in `user.modules`
// entries that carry a `custom` object (name, version, base URL, entry, icon, permissions, slots,
// network, and `granted`: what this person agreed to). This file is part of the start-up code (the
// rail and menu list custom pages), so it stays small: no MUI, no page code.
import { createElement } from 'react';

/** Installed custom modules that are on for this person, with their info. */
export const customModules = (user) => (user?.modules || []).filter((m) => m.custom && m.enabled);

/** A custom module's entry in the modules list, or null. */
export const customEntry = (user, id) => (user?.modules || []).find((m) => m.id === id && m.custom) || null;

/** The module's page slot, or null. */
export const pageSlot = (info) => info?.slots?.find((s) => s.type === 'page') || null;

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

// What a custom module may ask for, in plain words: short (chips) and long (the consent screen).
export const PERMISSION_WORDS = {
  'notes.read': { short: 'Read notes', long: 'See your notes and the notes shared with you, except locked ones' },
  'notes.write': { short: 'Change notes', long: 'Create notes and change their text, labels, colour and pins. Each change is kept in History' },
  'labels.read': { short: 'See labels', long: 'See the names of your labels' },
  storage: { short: 'Keep its own data', long: 'Keep its own settings and data on the server' },
  events: { short: 'Know when notes change', long: 'Be told when notes are created or changed' },
};
export const permissionShort = (p) => PERMISSION_WORDS[p]?.short || p;
export const permissionLong = (p) => PERMISSION_WORDS[p]?.long || p;

export const SLOT_WORDS = {
  page: (s) => `A page${s.title ? ` (${s.title})` : ''}`,
  settings: () => 'A Settings panel',
  panel: (s) => `A note side panel (${s.title})`,
  codeblock: (s) => `“${s.language}” code blocks`,
  note_action: (s) => `Note menu: ${s.title}`,
  command: (s) => `Command: ${s.title}`,
};
export const slotText = (s) => SLOT_WORDS[s.type]?.(s) || s.type;
