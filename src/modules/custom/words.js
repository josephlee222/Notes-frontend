// What custom modules ask for and where they show, in words: for the question what a module may do, Settings and Admin.
import { msg, t } from '../../i18n';

// The permissions, short (chips) and long (the consent screen).
const PERMISSION_WORDS = {
  __proto__: null,
  'notes.read': { short: msg('Read notes'), long: msg('See your notes and the notes shared with you, except locked ones') },
  'notes.write': { short: msg('Edit notes'), long: msg('Create, edit and archive notes, and change labels, colour, pins and reminders. Text changes are saved in Version history') },
  'labels.read': { short: msg('Read labels'), long: msg('See the names of your labels') },
  storage: { short: msg('Store data'), long: msg('Store its own settings and data on this server') },
  uploads: { short: msg('Upload images'), long: msg('Add images to your files on this server. They count towards your storage') },
  packages: { short: msg('Export modules'), long: msg('Export created modules. Asks before saving or installing') },
  gallery: { short: msg('Use the gallery'), long: msg('Show items others share. Asks before sharing yours') },
  events: { short: msg('Detect note changes'), long: msg('See which notes are created, changed or deleted while it is open') },
};
/** webhooks:<ids|note>:<host>: what goes to the module's own server, and where (hook_permission in the backend). */
function webhookWords(p) {
  const [, what, host] = /^webhooks:(ids|note):(.+)$/.exec(p) || [];
  if (!host) return null;
  return what === 'note'
    ? {
        short: t('Send notes to {host}', { host }),
        long: t('Send your notes and notes shared with you to {host} on every change, even while the app is closed. Locked notes are sent without title and text', { host }),
      }
    : {
        short: t('Notify {host} of changes', { host }),
        long: t("Notify {host} of created, changed or deleted notes, even while the app is closed. Note content isn't sent", { host }),
      };
}
/** network:<host>: another site the module's page talks to. */
function networkWords(p) {
  const [, host] = /^network:(.+)$/.exec(p) || [];
  return host && { short: t('Connect to {host}', { host }), long: t('Exchange data with {host}, including anything the module can read', { host }) };
}
function words(p) {
  const known = PERMISSION_WORDS[p];
  if (known) return { short: t(known.short), long: t(known.long) };
  return webhookWords(p) || networkWords(p) || { short: p, long: p };
}
export const permissionShort = (p) => words(p).short;
export const permissionLong = (p) => words(p).long;

// (What the module maker makes up where a name has no letters for it says nothing to anyone: idFor() in its home/names.js.)
const isMadeUp = (language) => /^my-module(-[a-z0-9]{4})*$/.test(language);
const SLOT_WORDS = {
  __proto__: null,
  page: (s) => (s.title ? t('Page: {title}', { title: s.title }) : t('Page')),
  settings: () => t('Settings panel'),
  panel: (s) => t('Side panel: {title}', { title: s.title }),
  codeblock: (s) => (isMadeUp(s.language) ? t('Note block') : t('Code block: {language}', { language: s.language })),
  note_action: (s) => t('Note menu: {title}', { title: s.title }),
  command: (s) => t('Command: {title}', { title: s.title }),
};
export const slotText = (s) => SLOT_WORDS[s.type]?.(s) || s.type;
