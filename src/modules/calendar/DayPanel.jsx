import { memo } from 'react';
import { Box, Card, CardActionArea, CardContent, Checkbox, Stack, Typography } from '@mui/material';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import InlineMarkdown from '../../components/InlineMarkdown';
import RepeatMark from '../../components/RepeatMark';
import { useShell } from '../../components/shell';
import { formatDate, timeOf } from '../../format';
import { t } from '../../i18n';
import { isLocked } from '../../lockedText';
import { struck } from '../../markdown/listLook';
import { useAfterTransition, useMotionNav } from '../../motion';
import { inlinePlain } from '../../preview';
import { setDone } from '../../tasks';
import { whenOf } from './whenOf';

const NONE = [];

/** What is on the chosen day, and the next reminders. Drawn again only when one of these changes, not with every month. */
export default memo(function DayPanel({ day, tasks = NONE, reminders = NONE, notes = NONE, upcoming, by, rings, side }) {
  const { toast } = useShell();
  const motionNav = useMotionNav();
  // The item grows into its note.
  const open = (n, from) => motionNav.openNote(n, { from });
  const openTask = (t, from) => motionNav.openNote(t.note, { from, state: { focusLine: t.line } });
  const tick = async (task, done) => {
    const res = await setDone(task, done);
    if (!res) toast(t("Couldn't update that note. It may have changed or be view only."));
  };

  // A note, or with a time its reminder then.
  const card = (n, reminder) => (
    <Card key={(reminder ? `r${reminder} ` : 'n') + n.id}>
      <CardActionArea onClick={(e) => open(n, e.currentTarget.parentElement)}>
        <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            {reminder && <AlarmOutlined fontSize="small" sx={{ color: 'primary.main' }} />}
            <Typography sx={{ fontWeight: 600, flex: 1 }} noWrap>
              {isLocked(n) ? t('Locked note') : n.title || t('Untitled')}
            </Typography>
            {n.archived && <ArchiveOutlined fontSize="small" titleAccess={t('Archived', { ctx: 'state' })} sx={{ color: 'text.secondary' }} />}
            <Typography variant="caption" color="textSecondary">
              {timeOf(new Date(reminder || whenOf(n, by)))}
              {reminder && n.reminder_repeat && <RepeatMark />}
            </Typography>
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );

  const taskRow = (task) => (
    <Card key={task.key}>
      <Stack direction="row" sx={{ alignItems: 'flex-start' }}>
        <Checkbox
          checked={task.done}
          disabled={task.note.permission === 'view'}
          onChange={(e) => tick(task, e.target.checked)}
          slotProps={{ input: { 'aria-label': t(task.done ? 'Mark "{task}" not done' : 'Mark "{task}" done', { task: inlinePlain(task.text) }) } }}
          sx={{ mt: 0.25 }}
        />
        <CardActionArea onClick={(e) => openTask(task, e.currentTarget.parentElement)} sx={{ py: 1, pr: 1.5, borderRadius: 0, minWidth: 0 }}>
          <Typography sx={{ overflowWrap: 'anywhere', ...(task.done ? { ...struck, color: 'text.secondary' } : {}) }}>
            <InlineMarkdown>{task.text}</InlineMarkdown>
          </Typography>
          <Typography variant="caption" color="textSecondary" noWrap component="div">
            {task.note.title || t('Untitled')}
          </Typography>
        </CardActionArea>
      </Stack>
    </Card>
  );

  // The chosen day's entries. A busy day can hold hundreds; while the page transition runs only the
  // first screenful is drawn, the rest right after it (they are below the fold).
  const settled = useAfterTransition();
  const dayItems = [
    ...tasks.filter((t) => !t.done).map(taskRow),
    ...reminders.map(({ n, at }) => card(n, at)),
    ...tasks.filter((t) => t.done).map(taskRow),
    ...notes.map((n) => card(n, false)),
  ].slice(0, settled ? undefined : 12);

  return (
    <>
      <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600, mt: side ? 0 : 3, mb: 1 }}>
        {formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' })}
      </Typography>
      <Stack spacing={1}>
        {dayItems}
        {!reminders.length && !notes.length && !tasks.length && (
          <Typography variant="body2" color="textSecondary">
            {t('Nothing on this day.')}
          </Typography>
        )}
      </Stack>
      {upcoming.length > 0 && (
        <>
          <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600, mt: 3, mb: 1 }}>
            {t('Upcoming reminders')}
          </Typography>
          <Stack spacing={1}>
            {upcoming.map((n) => (
              <Box key={n.id}>
                <Typography variant="caption" color="textSecondary">
                  {formatDate(new Date(n.reminder_at), { weekday: 'short', month: 'short', day: 'numeric' })}
                  {rings && n.reminder_repeat && ` · ${rings.repeatLabel(n.reminder_repeat)}`}
                </Typography>
                {card(n, Date.parse(n.reminder_at))}
              </Box>
            ))}
          </Stack>
        </>
      )}
    </>
  );
});
