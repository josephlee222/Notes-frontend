import { Box, Button, Typography } from '@mui/material';
import { num, t } from '../../i18n';

/**
 * The notes of the Reminders view under their days (groups: see reminders.js), with headings like the Tasks page has.
 * `grid(notes, start, props)` draws the cards; props go to each of them. onDone(notes) puts reminders away.
 */
export default function ReminderGroups({ groups, shown, grid, onDone }) {
  const parts = [];
  let start = 0;
  for (const { key, label, notes } of groups) {
    if (start >= shown) break; // (the rest is drawn in a moment, see useProgressiveCount)
    const passed = key === 'earlier';
    parts.push(
      <Box key={key} component="section" aria-label={t(label)}>
        <Box data-glide={key} sx={{ display: 'flex', alignItems: 'center', minHeight: 48, pl: 1, mt: start ? 1 : 0 }}>
          <Typography variant="subtitle2" component="h2" sx={{ flex: 1, display: 'flex', gap: 1, fontWeight: 600, color: key === 'today' ? 'text.primary' : 'text.secondary' }}>
            {t(label)}
            <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500 }}>
              {num(notes.length)}
            </Box>
          </Typography>
          {passed && notes.length > 1 && (
            <Button size="small" onClick={() => onDone(notes)} sx={{ px: 1.5 }}>
              {t('Clear all')}
            </Button>
          )}
        </Box>
        {grid(notes, start, passed && { done: true })}
      </Box>,
    );
    start += notes.length;
  }
  return parts;
}
