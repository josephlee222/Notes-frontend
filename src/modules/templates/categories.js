import { msg, t } from '../../i18n';

// The marketplace's categories by the id the server knows them by (src/templateCategories.js lists them).
const NAMES = { work: msg('work'), personal: msg('personal'), study: msg('study'), planning: msg('planning'), other: msg('other') };

/** What people read for a category; one this app doesn't know yet shows as the server sent it. */
export const categoryName = (id) => (NAMES[id] ? t(NAMES[id]) : id);
