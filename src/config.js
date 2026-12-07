// API base URL is set at build time with VITE_API_BASE_URL.
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://notes-api.cat2.link').replace(/\/$/, '');
