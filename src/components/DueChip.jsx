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
