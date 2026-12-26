// Custom modules (phase 4): what the app knows about them comes from the server, in `user.modules`
// entries that carry a `custom` object (name, version, base URL, entry, icon, permissions, slots,
// network, and `granted`: what this person agreed to). This file is part of the start-up code (the
// rail and menu list custom pages), so it stays small: no MUI, no page code.
import { createElement } from 'react';
import { aside, msg, t } from '../../i18n';

/** Installed custom modules that are on for this person, with their info. */
export const customModules = (user) => (user?.modules || []).filter((m) => m.custom && m.enabled);

/** A custom module's entry in the modules list, or null. */
export const customEntry = (user, id) => (user?.modules || []).find((m) => m.id === id && m.custom) || null;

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
      .map((slot) => ({ key: `module:${m.id}:${slot.type}:${slot.title}`, type: slot.type, id: m.id, info: m.custom, slot, label: slot.title })),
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

// What a custom module may ask for, in plain words: short (chips) and long (the consent screen).
export const PERMISSION_WORDS = {
  __proto__: null,
  'notes.read': { short: msg('Read notes'), long: msg('See your notes and the notes shared with you, except locked ones') },
  'notes.write': { short: msg('Change notes'), long: msg('Create notes, and change their text, labels, colour, pins and reminders or archive them. Text changes are kept in History') },
  'labels.read': { short: msg('See labels'), long: msg('See the names of your labels') },
  storage: { short: msg('Keep its own data'), long: msg('Keep its own settings and data on this server') },
  events: { short: msg('Know when notes change'), long: msg('Be told which notes are created, changed or deleted while it is open') },
};
/** webhooks:<ids|note>:<host>: what goes to the module's own server, and where (hook_permission in the backend). */
function webhookWords(p) {
  const [, what, host] = /^webhooks:(ids|note):(.+)$/.exec(p) || [];
  if (!host) return null;
  return what === 'note'
    ? {
        short: t('Send notes to {host}', { host }),
        long: t('Send your notes and the notes shared with you to {host} whenever they change, also while the app is closed. Locked notes go without their title and text', { host }),
      }
    : {
        short: t('Tell {host} about changes', { host }),
        long: t('Tell {host} which notes are created, changed or deleted, also while the app is closed. Not what they say', { host }),
      };
}
function words(p) {
  const known = PERMISSION_WORDS[p];
  if (known) return { short: t(known.short), long: t(known.long) };
  return webhookWords(p) || { short: p, long: p };
}
export const permissionShort = (p) => words(p).short;
export const permissionLong = (p) => words(p).long;

export const SLOT_WORDS = {
  __proto__: null,
  page: (s) => (s.title ? t('A page ({title})', { title: s.title }) : t('A page')),
  settings: () => t('A Settings panel'),
  panel: (s) => t('A note side panel ({title})', { title: s.title }),
  codeblock: (s) => t('“{language}” code blocks', { language: s.language }),
  note_action: (s) => t('Note menu: {title}', { title: s.title }),
  command: (s) => t('Command: {title}', { title: s.title }),
};
export const slotText = (s) => SLOT_WORDS[s.type]?.(s) || s.type;
