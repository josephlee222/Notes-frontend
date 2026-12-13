// Wording for AI app access (scopes, label limits) and how long ago something happened.
import { dateOnly } from '../format';

export const SCOPE_LABEL = { 'notes:read': 'Read', 'notes:write': 'Edit', 'notes:trash': 'Trash', 'notes:share': 'Share' };

export function ago(iso) {
  if (!iso) return 'never';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)} days ago`;
  return dateOnly(iso);
}

const SCOPE_VERB = { 'notes:read': 'read', 'notes:write': 'edit', 'notes:trash': 'move to trash', 'notes:share': 'share' };

export function scopeSummary(scopes) {
  const verbs = Object.keys(SCOPE_VERB).filter((s) => scopes.includes(s)).map((s) => SCOPE_VERB[s]);
  if (!verbs.length) return '';
  const list = verbs.length === 1 ? verbs[0] : `${verbs.slice(0, -1).join(', ')} and ${verbs[verbs.length - 1]}`;
  return `Can ${list}`;
}

export const limitText = (limit) => (limit?.length ? `Only ${limit.map((l) => l.split('/').join(' › ')).join(', ')}` : 'All your notes');
