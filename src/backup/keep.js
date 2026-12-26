// Notes from Google Keep, as Google Takeout gives them: a JSON file for each note, next to its pictures.
import { dedupeLabels, fitTitle, aboveText } from '../notes';

// Keep's colours and the nearest one here.
const COLORS = { RED: 'red', ORANGE: 'amber', YELLOW: 'amber', GREEN: 'green', TEAL: 'teal', CERULEAN: 'blue', BLUE: 'blue', PURPLE: 'purple', PINK: 'red', BROWN: 'grey', GRAY: 'grey' };
const when = (usec) => (usec > 0 ? new Date(Math.min(usec / 1000, Date.now())).toISOString() : null);
const item = ({ text, isChecked }) => `- [${isChecked ? 'x' : ' '}] ${(text || '').replace(/\s*\n\s*/g, ' ')}`;

/** Other files in Keep's folder that say what the JSON says too. */
export const besideKeep = (path) => /(^|\/)Keep\/([^/]+\.html|Labels\.txt)$/.test(path);

/** { note, files, trashed } of a JSON file, or null when it isn't one of Keep's. files: paths of pictures and recordings. */
export function fromKeep(json) {
  let k;
  try {
    k = JSON.parse(json);
  } catch {
    return null;
  }
  if (!k || typeof k !== 'object' || !('isTrashed' in k) || !('userEditedTimestampUsec' in k)) return null;
  const [title, rest] = fitTitle((k.title || '').normalize('NFC'));
  const text = [k.textContent, (k.listContent || []).map(item).join('\n')].filter(Boolean).join('\n\n');
  const edited = when(k.userEditedTimestampUsec) || new Date().toISOString();
  return {
    trashed: !!k.isTrashed,
    files: (k.attachments || []).map((a) => a.filePath).filter(Boolean),
    note: {
      title,
      content: aboveText(rest, text),
      tags: dedupeLabels((k.labels || []).map((l) => (l.name || '').normalize('NFC'))),
      pinned: !!k.isPinned,
      archived: !!k.isArchived,
      color: COLORS[k.color] || null,
      created_at: when(k.createdTimestampUsec) || edited,
      edited_at: edited,
    },
  };
}
