// Wording for AI app access (scopes, label limits) and how long ago something happened.
import { dateOnly } from '../format';
import { commas, msg, t, tn } from '../i18n';

export const SCOPE_TEXT = {
  'notes:read': msg('Read your notes'),
  'notes:write': msg('Create and edit notes'),
  'notes:trash': msg('Move notes to the trash'),
  'notes:share': msg('Share notes with people'),
};

export function ago(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 90) return t('just now');
  if (s < 3600) return t('{n} min ago', { n: Math.round(s / 60) });
  if (s < 86400) return t('{n} h ago', { n: Math.round(s / 3600) });
  if (s < 86400 * 30) return tn(Math.round(s / 86400), '{n} day ago', '{n} days ago');
  return dateOnly(iso);
}

const NAME_MAX = 60;
/** An app's name for a title: apps pick their own, up to 120 letters long. */
export function shortName(name) {
  const letters = [...name];
  return letters.length > NAME_MAX ? `${letters.slice(0, NAME_MAX).join('').trimEnd()}…` : name;
}

export const usedText = (iso) => (iso ? t('used {when}', { when: ago(iso) }) : t('used never'));

// By what is allowed besides reading, which always is.
const CAN = {
  '': msg('Can read'),
  write: msg('Can read and edit'),
  trash: msg('Can read and move to trash'),
  share: msg('Can read and share'),
  'write trash': msg('Can read, edit and move to trash'),
  'write share': msg('Can read, edit and share'),
  'trash share': msg('Can read, move to trash and share'),
  'write trash share': msg('Can read, edit, move to trash and share'),
};

export const scopeSummary = (scopes) => t(CAN[['write', 'trash', 'share'].filter((s) => scopes.includes(`notes:${s}`)).join(' ')]);

/** Which notes an app may see. The server sends no labels at all ([]) for a limit it can't read any more. */
export function limitText(limit) {
  if (!limit) return t('All your notes');
  if (!limit.length) return t('Sees no notes until you choose its labels again');
  return t('Only {labels}', { labels: commas(limit.map((l) => l.split('/').join(' › '))) });
}
