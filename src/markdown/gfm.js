import remarkGfm from 'remark-gfm';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkCjkStrike from 'remark-cjk-friendly-gfm-strikethrough';

/**
 * How the app reads Markdown, the same in the editor, on pages and in task text: GitHub's kind, and marks next to
 * Japanese and Chinese text work without spaces around them (**重要：**必ず読む, which plain Markdown leaves as typed).
 */
export const GFM = [remarkGfm, remarkCjkFriendly, remarkCjkStrike];
