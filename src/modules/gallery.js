// What people share with each other in a module (app/modules/custom/gallery.py in the backend), as far as the app's own windows for sharing and
// reporting ask for it. What a module asks for goes through custom/bridge.js, and what admins do is in galleryAdmin.js. Not in api.js, which is in the app's start-up code.
import { api } from '../api';

const of = (module) => `/api/ext/${encodeURIComponent(module)}/gallery`;
const resultOf = (r) => r.result;

export const Gallery = {
  // (see itemToShare() in custom/gallery.js) -> { id, revision }
  share: (module, item) => api(of(module), { method: 'POST', body: item, retry: false }).then((r) => resultOf(r).shared),
  // The reason as in templateReports.js.
  report: (module, id, reason) => api(`${of(module)}/${encodeURIComponent(id)}/report`, { method: 'POST', body: { reason } }).then(resultOf),
};

/** About how many bytes the server will count. */
export const sizeOf = ({ card, content }) => new Blob([JSON.stringify(card), JSON.stringify(content)]).size;
