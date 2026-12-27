import remarkGfm from 'remark-gfm';
import remarkCjkFriendly from 'remark-cjk-friendly/parseOnly';
import remarkCjkStrike from 'remark-cjk-friendly-gfm-strikethrough/parseOnly';
import { remarkAddresses } from './addresses';
import { remarkEmptyTasks } from './emptyTasks';
import { remarkFrontMatter } from './frontMatter';

/**
 * How the app reads Markdown, the same in the editor, on pages and in task text: GitHub's kind, and
 * - marks next to Japanese and Chinese text work without spaces around them (**重要：**必ず読む, which plain Markdown
 *   leaves as typed), and web addresses end where such text begins;
 * - settings at the top of a note (front matter) are a block of their own;
 * - a checklist item can be empty.
 */
export const GFM = [remarkGfm, remarkCjkFriendly, remarkCjkStrike, remarkAddresses, remarkEmptyTasks, remarkFrontMatter];
