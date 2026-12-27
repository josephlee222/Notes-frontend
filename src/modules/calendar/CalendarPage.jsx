import { Children, useId, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { useToday } from '../../useLatest';
import { Box, ButtonBase, Card, Checkbox, CardActionArea, CardContent, IconButton, Stack, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import Today from '@mui/icons-material/Today';
import TopBar from '../../components/TopBar';
import { inReminders } from '../../components/noteFilters';
import { useNotes } from '../../hooks';
import { isLocked } from '../../lockedText';
import { editedAt } from '../../noteFields';
import { DUR, EASE, transition, useAfterTransition, useMotionNav } from '../../motion';
import { inlinePlain } from '../../preview';
import { collectTasks, setDone } from '../../tasks';
import { useModule } from '../useModules';
import InlineMarkdown from '../../components/InlineMarkdown';
import { useShell } from '../../components/shell';
import Page from '../../components/Page';
import { formatDate, timeOf } from '../../format';
import { struck } from '../../markdown/listLook';
import { commas, num, t, tn } from '../../i18n';
import { useSearchParams } from 'react-router-dom';
import { dayByKey } from './gridKeys';

// A note shows on the day it was last edited or the day it was created.
const whenOf = (n, by) => (by === 'edited' ? editedAt(n) : n.created_at);
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const sameDay = (a, b) => dayKey(a) === dayKey(b);

function linkedDay(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null; // rejects 2026-02-31
}

// A calendar grid's rows are weeks: seven cells each, for screen readers only (they take no place in the layout).
const inWeeks = (cells) => {
  const all = Children.toArray(cells);
  return Array.from({ length: all.length / 7 }, (_, i) => (
    <Box key={i} role="row" sx={{ display: 'contents' }}>
      {all.slice(i * 7, i * 7 + 7)}
    </Box>
  ));
};

export default function Calendar() {
  const notes = useNotes();
  const { toast } = useShell();
  // /calendar?date=YYYY-MM-DD (from an AI app's agenda card, or any link) opens on that day.
  const [params] = useSearchParams();
  const [start] = useState(() => linkedDay(params.get('date')) || new Date());
  const [month, setMonth] = useState(() => new Date(start.getFullYear(), start.getMonth(), 1));
  const [day, setDay] = useState(start);
  // A new link while the calendar is already open moves it too.
  const linked = params.get('date');
  const [seen, setSeen] = useState(linked);
  if (linked !== seen) {
    setSeen(linked);
    const d = linkedDay(linked);
    if (d) {
      setDay(d);
      setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    }
  }
  const [by, setBy] = useState('edited');
  // Tablets and up: taller cells that name what's on each day. Wide windows: the month fills
  // the height and the chosen day sits in a panel beside it instead of below.
  const roomy = useMediaQuery('(min-width:600px)');
  const side = useMediaQuery('(min-width:1100px)');
  const perCell = side ? 3 : 2;

  // Tasks' due dates show here only while the Tasks module is on.
  const withTasks = useModule('tasks');
  const withReminders = useModule('reminders');
  const index = useMemo(() => {
    const map = new Map();
    const add = (k, kind, n) => {
      if (!map.has(k)) map.set(k, { notes: [], reminders: [], tasks: [] });
      map.get(k)[kind].push(n);
    };
    for (const n of notes || []) {
      if (!n.title && !n.content && !n.encrypted) continue;
      const at = whenOf(n, by);
      if (at && !n.archived) add(dayKey(new Date(at)), 'notes', n);
      if (withReminders && inReminders(n)) add(dayKey(new Date(n.reminder_at)), 'reminders', n);
    }
    // Tasks with a due date ("📅 2026-12-12") sit on that day.
    for (const t of withTasks ? collectTasks((notes || []).filter((n) => !n.archived)) : []) {
      if (!t.due) continue;
      const [y, m, d] = t.due.split('-').map(Number);
      add(dayKey(new Date(y, m - 1, d)), 'tasks', t);
    }
    return map;
  }, [notes, by, withTasks, withReminders]);

  const cells = useMemo(() => {
    const first = new Date(month);
    const startOffset = (first.getDay() + 6) % 7; // weeks start on Monday
    const start = new Date(first);
    start.setDate(1 - startOffset);
    // Only the weeks this month touches: 4 to 6 rows instead of always 6.
    const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const weeks = Math.ceil((startOffset + days) / 7);
    return Array.from({ length: weeks * 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [month]);

  const today = useToday();
  const monthId = useId();
  // The month is one stop for the Tab key: the chosen day, or while that isn't shown today or the 1st. The arrow keys
  // choose another day, and turn the page where the month ends.
  const inCells = (d) => cells.find((c) => sameDay(c, d));
  const stop = inCells(day) || inCells(today) || month;
  const onKeyDown = (e) => {
    const from = cells[e.target.dataset.cell];
    const to = from && dayByKey(e, from);
    if (!to) return;
    e.preventDefault();
    const grid = e.currentTarget;
    flushSync(() => {
      setDay(to);
      setMonth(new Date(to.getFullYear(), to.getMonth(), 1));
    });
    grid.querySelector('[tabindex="0"]')?.focus();
  };
  const sel = index.get(dayKey(day)) || { notes: [], reminders: [], tasks: [] };
  const motionNav = useMotionNav();
  // The item grows into its note.
  const open = (n, from) => motionNav.openNote(n, { from });
  const openTask = (t, from) => motionNav.openNote(t.note, { from, state: { focusLine: t.line } });
  const tick = async (task, done) => {
    const res = await setDone(task, done);
    if (!res) toast(t("Couldn't update that note. It may have changed or be view only."));
  };
  const weekdays = cells.slice(0, 7).map((d) => formatDate(d, { weekday: 'short' }));
  const upcoming = (notes || [])
    .filter((n) => withReminders && inReminders(n) && new Date(n.reminder_at) >= today)
    .sort((a, b) => a.reminder_at.localeCompare(b.reminder_at))
    .slice(0, 5);

  const card = (n, reminder) => (
    <Card key={(reminder ? 'r' : 'n') + n.id}>
      <CardActionArea onClick={(e) => open(n, e.currentTarget.parentElement)}>
        <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            {reminder && <AlarmOutlined fontSize="small" sx={{ color: 'primary.main' }} />}
            <Typography sx={{ fontWeight: 600, flex: 1 }} noWrap>
              {isLocked(n) ? t('Locked note') : n.title || t('Untitled')}
            </Typography>
            {n.archived && <ArchiveOutlined fontSize="small" titleAccess={t('Archived', { ctx: 'state' })} sx={{ color: 'text.secondary' }} />}
            <Typography variant="caption" color="textSecondary">
              {timeOf(new Date(reminder ? n.reminder_at : whenOf(n, by)))}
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
    ...sel.tasks.filter((t) => !t.done).map(taskRow),
    ...sel.reminders.map((n) => card(n, true)),
    ...sel.tasks.filter((t) => t.done).map(taskRow),
    ...sel.notes.map((n) => card(n, false)),
  ].slice(0, settled ? undefined : 12);

  const byToggle = (
    <ToggleButtonGroup exclusive size="small" value={by} onChange={(_, v) => v && setBy(v)} color="primary" sx={roomy ? {} : { mb: 1.5, display: 'flex', justifyContent: 'center' }}>
      <ToggleButton value="edited">{t('Edited')}</ToggleButton>
      <ToggleButton value="created">{t('Created')}</ToggleButton>
    </ToggleButtonGroup>
  );
  const dayPanel = (
    <>
        <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600, mt: side ? 0 : 3, mb: 1 }}>
          {formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' })}
        </Typography>
        <Stack spacing={1}>
          {dayItems}
          {!sel.reminders.length && !sel.notes.length && !sel.tasks.length && (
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
                  </Typography>
                  {card(n, true)}
                </Box>
              ))}
            </Stack>
          </>
        )}
    </>
  );

  return (
    <Page
      header={
        <TopBar title={t('Calendar')}>
          <IconButton
            color="inherit"
            aria-label={t('Today')}
            onClick={() => {
              const d = new Date();
              setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
              setDay(d);
            }}
          >
            <Today />
          </IconButton>
        </TopBar>
      }
    >
      <Box
        sx={{
          p: 2,
          pb: side ? 2 : 6,
          mx: 'auto',
          maxWidth: side ? 1440 : roomy ? 960 : 760,
          ...(side ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: 3, alignItems: 'start' } : {}),
        }}
      >
        <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" sx={{ alignItems: 'center', mb: 1, gap: 1 }}>
          <IconButton aria-label={t('Previous month')} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
            <ChevronLeft />
          </IconButton>
          <Typography id={monthId} component="h2" variant="h6" aria-live="polite" sx={{ flex: roomy ? 'none' : 1, minWidth: roomy ? 190 : 0, textAlign: 'center', fontWeight: 600 }}>
            {formatDate(month, { month: 'long', year: 'numeric' })}
          </Typography>
          <IconButton aria-label={t('Next month')} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
            <ChevronRight />
          </IconButton>
          {roomy && <Box sx={{ flex: 1 }} />}
          {roomy && byToggle}
        </Stack>
        {!roomy && byToggle}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: roomy ? 0.75 : 0.5,
            // Wide windows: the week rows share the height left under the bars, within limits (and with room for larger text).
            ...(side ? { gridTemplateRows: `auto repeat(${cells.length / 7}, calc(clamp(84px, (var(--app-h) - 240px) / ${cells.length / 7}, 160px) + 6 * (1rem - 16px)))` } : roomy ? { gridAutoRows: 'minmax(92px, auto)', gridTemplateRows: 'auto' } : {}),
          }}
          role="grid"
          aria-labelledby={monthId}
          onKeyDown={onKeyDown}
        >
          {inWeeks(weekdays.map((w) => (
            <Typography key={w} role="columnheader" variant="caption" color="textSecondary" align="center" sx={{ py: 0.5 }}>
              {w}
            </Typography>
          )))}
          {inWeeks(cells.map((d, i) => {
            const e = index.get(dayKey(d));
            const inMonth = d.getMonth() === month.getMonth();
            const isSel = sameDay(d, day);
            const isToday = sameDay(d, today);
            const openTasks = (e?.tasks || []).filter((t) => !t.done);
            const date = formatDate(d, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
            const cell = {
              role: 'gridcell',
              'data-cell': i,
              tabIndex: sameDay(d, stop) ? 0 : -1,
              'aria-selected': isSel,
              'aria-current': isToday ? 'date' : undefined,
              'aria-label': commas([
                date,
                e?.notes.length && tn(e.notes.length, '{n} note', '{n} notes'),
                e?.reminders.length && tn(e.reminders.length, '{n} reminder', '{n} reminders'),
                openTasks.length && tn(openTasks.length, '{n} task due', '{n} tasks due'),
              ].filter(Boolean)),
              onClick: () => setDay(d),
            };
            if (roomy) {
              const items = [...openTasks.map((task) => ({ task })), ...(e?.reminders || []).map((n) => ({ n, r: true })), ...(e?.notes || []).map((n) => ({ n, r: false }))];
              const shown = items.slice(0, perCell);
              const more = items.length - shown.length;
              return (
                <ButtonBase
                  key={d.toISOString()}
                  {...cell}
                  sx={(theme) => ({
                    minWidth: 0,
                    borderRadius: '12px',
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    p: 0.75,
                    gap: 0.25,
                    overflow: 'hidden',
                    bgcolor: isSel ? 'accent.main' : inMonth ? alpha(theme.palette.text.primary, theme.palette.mode === 'dark' ? 0.06 : 0.035) : 'transparent',
                    color: isSel ? 'accent.contrastText' : inMonth ? 'text.primary' : 'text.secondary',
                    transition: transition('background-color', DUR.short3, EASE.standard),
                    '&:hover': { bgcolor: isSel ? 'accent.main' : alpha(theme.palette.text.primary, 0.08) },
                  })}
                >
                  <Box
                    component="span"
                    className={isToday && !isSel ? 'own-colour' : undefined}
                    sx={{
                      alignSelf: 'flex-start',
                      minWidth: '1.625rem',
                      height: '1.625rem',
                      px: 0.5,
                      borderRadius: '1rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.8125rem',
                      fontWeight: isToday ? 700 : 500,
                      bgcolor: isToday && !isSel ? 'primary.main' : 'transparent',
                      color: isToday && !isSel ? 'primary.contrastText' : 'inherit',
                    }}
                  >
                    {d.getDate()}
                  </Box>
                  {shown.map(({ n, r, task }) => (
                    <Stack key={task ? task.key : (r ? 'r' : 'n') + n.id} aria-hidden direction="row" spacing={0.5} sx={{ alignItems: 'center', minWidth: 0 }}>
                      {task ? (
                        <Box sx={{ width: 7, height: 7, flexShrink: 0, borderRadius: '2px', border: '1.5px solid', borderColor: isSel ? 'accent.contrastText' : 'text.primary' }} />
                      ) : (
                        <Box className="own-colour" sx={{ width: 6, height: 6, flexShrink: 0, borderRadius: '50%', bgcolor: isSel ? 'accent.contrastText' : r ? 'primary.main' : 'text.secondary' }} />
                      )}
                      <Typography component="span" noWrap sx={{ fontSize: '0.75rem', lineHeight: 1.5 }}>
                        {task ? inlinePlain(task.text) : isLocked(n) ? t('Locked note') : n.title || t('Untitled')}
                      </Typography>
                    </Stack>
                  ))}
                  {more > 0 && (
                    <Typography component="span" aria-hidden sx={{ fontSize: '0.6875rem', color: isSel ? 'inherit' : 'text.secondary', pl: 1.25 }}>
                      {t('+{n} more', { n: num(more) })}
                    </Typography>
                  )}
                </ButtonBase>
              );
            }
            return (
              <ButtonBase
                key={d.toISOString()}
                {...cell}
                sx={{
                  aspectRatio: '1',
                  borderRadius: '12px',
                  flexDirection: 'column',
                  gap: 0.5,
                  bgcolor: isSel ? 'accent.main' : 'transparent',
                  color: isSel ? 'accent.contrastText' : inMonth ? 'text.primary' : 'text.secondary',
                  ...(isToday && !isSel && { border: '2px solid', borderColor: 'primary.main' }),
                  transition: transition('background-color', DUR.short3, EASE.standard),
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: isToday ? 700 : 400 }}>
                  {d.getDate()}
                </Typography>
                <Stack direction="row" spacing={0.4} sx={{ height: 6 }}>
                  {e?.notes.length > 0 && <Box className="own-colour" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: isSel ? 'accent.contrastText' : 'text.secondary' }} />}
                  {e?.reminders.length > 0 && <Box className="own-colour" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: isSel ? 'accent.contrastText' : 'primary.main' }} />}
                  {openTasks.length > 0 && <Box sx={{ width: 6, height: 6, borderRadius: '1.5px', border: '1.5px solid', borderColor: isSel ? 'accent.contrastText' : 'text.primary', boxSizing: 'border-box' }} />}
                </Stack>
              </ButtonBase>
            );
          }))}
        </Box>
        <Stack direction="row" spacing={2} sx={{ mt: 1, justifyContent: 'center' }}>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Box className="own-colour" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'text.secondary' }} />
            <Typography variant="caption" color="textSecondary">
              {t('Notes')}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Box className="own-colour" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main' }} />
            <Typography variant="caption" color="textSecondary">
              {t('Reminders')}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '2px', border: '1.5px solid', borderColor: 'text.primary', boxSizing: 'border-box' }} />
            <Typography variant="caption" color="textSecondary">
              {t('Tasks due')}
            </Typography>
          </Stack>
        </Stack>

        {!side && dayPanel}
        </Box>
        {side && (
          <Box component="aside" aria-label={t('Selected day')} sx={{ position: 'sticky', top: 16, maxHeight: 'calc(var(--app-h) - 96px - env(safe-area-inset-top))', overflowY: 'auto', pt: 1, pr: 1.5, mr: -1.5 }}>
            {dayPanel}
          </Box>
        )}
      </Box>
    </Page>
  );
}
