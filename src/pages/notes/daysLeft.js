import { tn } from '../../i18n';

const DAY = 24 * 3600e3;
const daysLeft = (n) => (n.deleted_at ? Math.max(0, 30 - Math.floor((Date.now() - new Date(n.deleted_at)) / DAY)) : 30);

/** How long a note stays in the trash: "12 days left". */
export const daysText = (n) => tn(daysLeft(n), '{n} day left', '{n} days left');
