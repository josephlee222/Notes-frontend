// What custom modules ask for and where they show, in words: for the question what a module may do, Settings and Admin.
import { msg, t } from '../../i18n';

// The permissions, short (chips) and long (the consent screen).
const PERMISSION_WORDS = {
  __proto__: null,
  'notes.read': { short: msg('Read notes'), long: msg('See your notes and the notes shared with you, except locked ones') },
  'notes.write': { short: msg('Change notes'), long: msg('Create notes, and change their text, labels, colour, pins and reminders or archive them. Text changes are kept in History') },
  'labels.read': { short: msg('See labels'), long: msg('See the names of your labels') },
  storage: { short: msg('Keep its own data'), long: msg('Keep its own settings and data on this server') },
  uploads: { short: msg('Add pictures'), long: msg('Add pictures to your files on this server. They count towards your storage') },
  packages: { short: msg('Hand over modules'), long: msg('Offer modules it made, and ask before saving or installing') },
  gallery: { short: msg('Use the gallery'), long: msg('Show what others share, and ask before sharing yours') },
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
/** network:<host>: another site the module's page talks to. */
function networkWords(p) {
  const [, host] = /^network:(.+)$/.exec(p) || [];
  return host && { short: t('Connect to {host}', { host }), long: t('Exchange data with {host}. What it can read, it can send there', { host }) };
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
  page: (s) => (s.title ? t('A page ({title})', { title: s.title }) : t('A page')),
  settings: () => t('A Settings panel'),
  panel: (s) => t('A note side panel ({title})', { title: s.title }),
  codeblock: (s) => (isMadeUp(s.language) ? t('A block in a note') : t('“{language}” code blocks', { language: s.language })),
  note_action: (s) => t('Note menu: {title}', { title: s.title }),
  command: (s) => t('Command: {title}', { title: s.title }),
};
export const slotText = (s) => SLOT_WORDS[s.type]?.(s) || s.type;
