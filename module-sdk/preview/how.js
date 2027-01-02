// How the module is to be shown: ?theme=dark&lang=ja&ask=1 (it has to be allowed first) &view=1 (blocks can only be read) &fail=rate_limited (so do all its calls).
// And as people choose it in Settings: ?accent=blue (or %23aa3377) &tinted=1 &black=1 (in the dark theme) &size=125 (of the text, in percent) &font=literata (fonts/list.js).
// Kept for the tab, as the address changes on the way through the app.
const KEY = 'module-preview-how';
export const how = { ...JSON.parse(sessionStorage.getItem(KEY) || '{}'), ...Object.fromEntries(new URLSearchParams(location.search)) };
sessionStorage.setItem(KEY, JSON.stringify(how));
