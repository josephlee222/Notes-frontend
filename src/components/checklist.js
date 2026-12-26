// Notes that are only a checklist ("- [ ] item" lines), and mapping between source lines and items. What the checklist
// editor does with them is in checklist/model.js.

/** A line of a checklist: what stands before the words, its indent, its box, and the words. ("- [x](address)" is a link.) */
export const TASK = /^((\s*)[-*+]\s+\[( |x|X)\](?![([])\s?)(.*)$/;

// A note is edited as a checklist when every non-empty line is a checklist item.
export function isChecklist(content) {
  const lines = (content || '').split('\n').filter((l) => l.trim());
  return lines.length > 0 && lines.every((l) => TASK.test(l));
}

// Which item a line of the note's Markdown belongs to (blank lines are skipped when parsing).
export function itemForLine(content, line) {
  const lines = (content || '').split('\n');
  let i = -1;
  for (let n = 0; n <= Math.min(line, lines.length - 1); n++) if (lines[n].trim()) i++;
  return Math.max(0, i);
}
