import { Box } from '@mui/material';
import EventOutlined from '@mui/icons-material/EventOutlined';
import { dueLabel, todayKey } from '../tasks';

// A task's due date ("📅 2026-12-24" or "due:2026-12-24" in the text) shown as a small date chip.
export function DueChip({ date }) {
  const overdue = date < todayKey();
  const today = date === todayKey();
  return (
    <Box
      component="span"
      title={date}
      sx={(t) => ({
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        verticalAlign: 'baseline',
        px: '6px',
        mx: '2px',
        borderRadius: '8px',
        fontSize: '0.8em',
        fontWeight: 500,
        lineHeight: 1.6,
        textDecoration: 'none',
        border: 1,
        borderColor: overdue ? 'error.main' : 'divider',
        color: overdue ? 'error.main' : today ? (t.palette.mode === 'dark' ? 'accent.main' : 'primary.dark') : 'text.secondary',
        '& svg': { fontSize: '1.05em' },
      })}
    >
      <EventOutlined />
      {dueLabel(date)}
    </Box>
  );
}

const DUE = /(?:📅\s*|\bdue:\s*)(\d{4}-\d{2}-\d{2})\b/g;

// Turns due dates in text into due: links (rendered as DueChip), leaving code and links alone.
export function remarkDue() {
  const walk = (node) => {
    if (!node.children) return;
    const out = [];
    for (const c of node.children) {
      if (c.type === 'text' && DUE.test(c.value)) {
        DUE.lastIndex = 0;
        let last = 0;
        let m;
        while ((m = DUE.exec(c.value))) {
          if (m.index > last) out.push({ type: 'text', value: c.value.slice(last, m.index) });
          out.push({ type: 'link', url: `due:${m[1]}`, children: [{ type: 'text', value: m[0] }] });
          last = m.index + m[0].length;
        }
        if (last < c.value.length) out.push({ type: 'text', value: c.value.slice(last) });
        DUE.lastIndex = 0;
      } else {
        if (c.type !== 'link' && c.type !== 'code' && c.type !== 'inlineCode') walk(c);
        out.push(c);
      }
    }
    node.children = out;
  };
  return (tree) => walk(tree);
}
