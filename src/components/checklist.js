// Notes that are only a checklist ("- [ ] item" lines), and mapping between source lines and items.

const TASK = /^(\s*)[-*+]\s+\[( |x|X)\]\s?(.*)$/;

// A note is edited as a checklist when every non-empty line is a checklist item.
export function isChecklist(content) {
  const lines = (content || '').split('\n').filter((l) => l.trim());
  return lines.length > 0 && lines.every((l) => TASK.test(l));
}

export function parseChecklist(content) {
  return (content || '')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => {
      const m = TASK.exec(l);
      return { indent: m[1], checked: m[2] !== ' ', text: m[3] };
    });
}

// Which item a line of the note's Markdown belongs to (blank lines are skipped when parsing).
export function itemForLine(content, line) {
  const lines = (content || '').split('\n');
  let i = -1;
  for (let n = 0; n <= Math.min(line, lines.length - 1); n++) if (lines[n].trim()) i++;
  return Math.max(0, i);
}
