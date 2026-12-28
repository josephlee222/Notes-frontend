// The times offered for a reminder with one tap: in the reminder window, and to snooze one that rang.
import { t } from './i18n';

const at = (now, days, hour) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour);

export function quickTimes(now = new Date()) {
  const hour = { key: 'hour', label: t('In 1 hour'), at: new Date(now.getTime() + 3600e3) };
  const morning = { key: 'morning', label: t('Tomorrow 9 AM'), at: at(now, 1, 9) };
  const evening = at(now, 0, 18);
  if (evening > now) return [hour, { key: 'evening', label: t('This evening'), at: evening }, morning];
  return [hour, morning, { key: 'evening', label: t('Tomorrow evening'), at: at(now, 1, 18) }];
}
