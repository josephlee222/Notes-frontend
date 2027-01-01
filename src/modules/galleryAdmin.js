// What people share in all modules, for admins (app/modules/custom/gallery.py in the backend): Admin › Marketplace › From modules. What everybody else may
// ask is in gallery.js.
import { api } from '../api';
import { modulePath } from './custom/info';

const at = (id) => `/api/admin/module-gallery/${encodeURIComponent(id)}`;

/** Whether people can share something in a module, from what the app knows of it (see custom/info.js). */
export const hasGallery = (info) => [...(info?.permissions || []), ...(info?.optional || [])].includes('gallery');

/** Where the module shows one of them (see pageContext() in custom/gallery.js). */
export const galleryPath = (module, item) => `${modulePath(module)}?gallery=${encodeURIComponent(item)}`;

/** A shared thing is as in notes-sdk.js, without its content and with { hidden, module: { id, name, name_localized? }, report_count, reports } (20 reports at most). */
export const AdminGallery = {
  // which: 'all', or 'reported' (without those that are hidden) or 'hidden'. The newest first. -> { items, total, page, per_page }
  list: ({ which = 'all', q = '', page = 1, perPage = 30 } = {}) =>
    api(`/api/admin/module-gallery?${new URLSearchParams({ ...(which === 'reported' ? { reported: '1', hidden: '0' } : which === 'hidden' ? { hidden: '1' } : {}), ...(q.trim() ? { q: q.trim() } : {}), page: String(page), per_page: String(perPage) })}`),
  // { hidden?, clear_reports? } -> the thing as it is then
  change: (id, body) => api(at(id), { method: 'PATCH', body }),
  remove: (id) => api(at(id), { method: 'DELETE' }),
};
