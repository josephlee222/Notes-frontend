// How an answer is, in one line: { kind, text }. kind: 'good', 'warning' or 'error', 'same' where nothing changes, and nothing while it is read.
import { t, tn } from 'notes-kit';

/** answer, failed: what useAnswer() gives; isChange: of a project that is there. */
export function stateOf({ answer, failed }, isChange) {
  if (failed) return { kind: 'error', text: t("Couldn't load. Try again.") };
  if (!answer) return { text: t('Loading') };
  if (answer.why === 'asked') return { kind: 'warning', text: t('This is the prompt. Paste the response.') };
  if (answer.why) return { kind: 'warning', text: t('No module found. Paste the full response.') };
  if (answer.rest) return { kind: 'warning', text: t('Response incomplete') };
  if (answer.problems.some(({ level }) => level === 'error')) return { kind: 'error', text: t('Module has errors') };
  if (isChange && !answer.changes.length) return { kind: 'same', text: t('No changes') };
  const many = answer.told.filter(({ level }) => level !== 'hint').length;
  return many ? { kind: 'warning', text: tn(many, '{n} issue', '{n} issues') } : { kind: 'good', text: t('No issues') };
}
