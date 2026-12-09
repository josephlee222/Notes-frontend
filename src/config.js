// API base URL is set at build time with VITE_API_BASE_URL.
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://notes-api.cat2.link').replace(/\/$/, '');

// Largest file the server accepts (MAX_UPLOAD_MB on the API).
export const MAX_UPLOAD_MB = 25;
