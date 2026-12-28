// The times offered for a reminder with one tap: in the reminder window, and to snooze one that rang.
import { t } from './i18n';

const at = (now, days, hour) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour);

export function quickTimes(now = new Date()) {
  const evening = at(now, 0, 18);
  return [
    { key: 'hour', label: t('In 1 hour'), at: new Date(now.getTime() + 3600e3) },
    evening > now ? { key: 'evening', label: t('This evening'), at: evening } : { key: 'evening', label: t('Tomorrow evening'), at: at(now, 1, 18) },
    { key: 'morning', label: t('Tomorrow 9 AM'), at: at(now, 1, 9) },
  ];
}
