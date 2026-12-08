import { API_BASE } from './config';

// Images uploaded to our own server can be fetched resized: ?w=320 (thumbnails) or ?w=960
// (inline). The server falls back to the original when resizing wouldn't help. External images,
// audio and URLs that already carry a query are left alone.
const AUDIO_RE = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const OURS = new RegExp(`^(?:${esc(API_BASE)}|https://notes-api\\.cat2\\.link)?/uploads/[0-9a-fA-F-]{36}\\.[a-z0-9]{2,5}$`);

export const isOwnUpload = (src) => !!src && OURS.test(src) && !AUDIO_RE.test(src);
export const sized = (src, w) => (isOwnUpload(src) ? `${src}?w=${w}` : src);
