// How the module is to be shown: ?theme=dark&lang=ja&ask=1 (it has to be allowed first) &view=1 (blocks can only be read) &fail=rate_limited (so do all its calls).
// Kept for the tab, as the address changes on the way through the app.
const KEY = 'module-preview-how';
export const how = { ...JSON.parse(sessionStorage.getItem(KEY) || '{}'), ...Object.fromEntries(new URLSearchParams(location.search)) };
sessionStorage.setItem(KEY, JSON.stringify(how));
