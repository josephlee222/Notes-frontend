import { msg, t } from './i18n';

// Why someone reports a template. The server keeps the English sentence, and what they wrote about it on the lines
// after that (app/marketplace.py), so that an admin reads the reason in their own language.
export const OTHER = msg('Other');
export const REASONS = [msg('Spam or advertising'), msg('Offensive or hurtful'), msg('Shows private information'), OTHER];
const BEFORE = msg('Inappropriate or spam'); // what every report said until there was a choice
const RENAMED = { 'Something else': OTHER };

/** The longest text the server keeps with a reason. */
export const TEXT_MAX = 400;
export const reportOf = (reason, text) => [reason, text.trim()].filter(Boolean).join('\n');

/** { reason, text } to show for what the server keeps: the reason in words, and what the person wrote. */
export function readReport(stored) {
  const [said, ...rest] = (stored || '').split('\n');
  const first = RENAMED[said] || said;
  if (first === BEFORE || REASONS.includes(first)) return { reason: t(first), text: rest.join('\n') };
  return { reason: t('No reason given'), text: stored || '' };
}
