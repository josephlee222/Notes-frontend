// Where the app calls the API, set at build time with VITE_API_BASE_URL:
// - "same-origin": the API is served on this app's own origin (/api), as notes.cat2.link does through
//   nginx (nginx.conf). Same-origin calls need no CORS preflight, which saves a round trip per request.
// - a URL such as https://notes-api.cat2.link or http://localhost:5000: call that origin directly.
// Unset, builds call the production API directly.
const RAW = import.meta.env.VITE_API_BASE_URL || 'https://notes-api.cat2.link';
export const API_BASE = RAW === 'same-origin' ? '' : RAW.replace(/\/$/, '');

// The API's origin as shown to people (Settings).
export const API_ORIGIN = API_BASE || (typeof location !== 'undefined' ? location.origin : '');

// Largest file the server accepts (MAX_UPLOAD_MB on the API).
export const MAX_UPLOAD_MB = 25;

// The longest display name the server accepts.
export const NAME_MAX = 60;
