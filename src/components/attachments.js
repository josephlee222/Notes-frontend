// Attachment links in notes: [📎 name](upload url "attachment SIZE"), as opposed to pictures and recordings.
import { API_BASE } from '../config';
import { t } from '../i18n';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const UPLOAD = new RegExp(`^(?:${esc(API_BASE)}|https://notes-api\\.cat2\\.link)/uploads/[0-9a-fA-F-]{36}\\.([a-z0-9]{2,5})$`);
const MEDIA = /^(jpg|jpeg|png|gif|webp|webm|ogg|oga|mp3|m4a|wav|aac|opus)$/;

// A link to a file uploaded to this app that isn't a picture or recording.
export function isAttachment(href, title) {
  const m = UPLOAD.exec(href || '');
  return !!m && (!MEDIA.test(m[1]) || /^attachment\b/.test(title || ''));
}

export function formatSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** A name as it is kept in a note. */
export const fileName = (name) => name.replace(/[[\]\s]+/g, ' ').trim() || t('file', { ctx: 'name' });

// What Markdown would read as bold, code or a tag (__init__.py, *draft*.pdf) stands there with backslashes: a link with
// more than plain text in it isn't a file card. (Of __ at the end of a word one, too: plain.js takes the pair for bold that
// began in another line.)
const SIGNS = /\\(?=[!-/:-@[-`{-~]|$)|([*`~$])(?=.*\1)|(?<![\p{L}\p{N}]_*)_(?=.*_(?![\p{L}\p{N}_]))|_(?=_+(?![\p{L}\p{N}_]))|<(?=[a-z/!?])|&(?=#?\w+;)/giu;
export const nameText = (name) => name.replace(SIGNS, '\\$&');
const nameIn = (text) => text.replace(/\\([!-/:-@[-`{-~])/g, '$1');

// Markdown for an uploaded attachment: [📎 name](url "attachment 1.2 MB")
export function attachmentMarkdown(res, file) {
  return `[📎 ${nameText(fileName(res.original_name || file?.name || ''))}](${res.url} "attachment ${formatSize(res.size)}")`;
}

export const extOf = (href) => (UPLOAD.exec(href || '') || [])[1] || '';

const ATT_LINK = /\[📎 ?([^\]\n]*)\]\((\S+?)(?: "attachment ([^"\n]*)")?\)/g;

// The files linked in a note's Markdown: [{ name, href, size, index, length }].
export function attachmentsIn(content) {
  const out = [];
  ATT_LINK.lastIndex = 0;
  let m;
  while ((m = ATT_LINK.exec(content || ''))) {
    if (isAttachment(m[2], m[3] != null ? `attachment ${m[3]}` : '')) out.push({ name: nameIn(m[1]), href: m[2], size: m[3] || '', index: m.index, length: m[0].length });
  }
  return out;
}
