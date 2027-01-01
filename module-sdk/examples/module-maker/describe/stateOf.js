// How an answer is, in one line: { kind, text }. kind: 'good', 'warning' or 'error', 'same' where nothing changes, and nothing while it is read.
import { t, tn } from 'notes-kit';

/** answer, failed: what useAnswer() gives; isChange: of a project that is there. */
export function stateOf({ answer, failed }, isChange) {
  if (failed) return { kind: 'error', text: t("Couldn't load this. Try again.") };
  if (!answer) return { text: t('Loading') };
  if (answer.why === 'asked') return { kind: 'warning', text: t('This is the request. Paste the answer.') };
  if (answer.why) return { kind: 'warning', text: t('No module in this. Paste the whole answer.') };
  if (answer.rest) return { kind: 'warning', text: t('The answer was cut off') };
  if (answer.problems.some(({ level }) => level === 'error')) return { kind: 'error', text: t("It doesn't run yet") };
  if (isChange && !answer.changes.length) return { kind: 'same', text: t('Nothing changes') };
  const many = answer.told.filter(({ level }) => level !== 'hint').length;
  return many ? { kind: 'warning', text: tn(many, '{n} thing to look at', '{n} things to look at') } : { kind: 'good', text: t('It works') };
}
