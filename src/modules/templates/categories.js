import { msg, t } from '../../i18n';

// The marketplace's categories by the id the server knows them by (src/templateCategories.js lists them).
const NAMES = { work: msg('work'), personal: msg('personal'), study: msg('study'), planning: msg('planning'), other: msg('other') };

/** What people read for a category, with a capital; one this app doesn't know yet shows as the server sent it. */
export const categoryName = (id) => {
  const name = NAMES[id] ? t(NAMES[id]) : id;
  return name.charAt(0).toUpperCase() + name.slice(1);
};
