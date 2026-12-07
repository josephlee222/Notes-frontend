import { useMemo, useState } from 'react';
import { Box, ButtonBase, Card, CardActionArea, CardContent, IconButton, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import Today from '@mui/icons-material/Today';
import { useNavigate } from 'react-router-dom';
import TopBar from '../components/TopBar';
import { useNotes } from '../hooks';
import { navTransition } from '../motion';

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const sameDay = (a, b) => dayKey(a) === dayKey(b);

export default function Calendar() {
  const notes = useNotes();
  const nav = useNavigate();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [day, setDay] = useState(() => new Date());
  const [by, setBy] = useState('updated_at');

  const index = useMemo(() => {
    const map = new Map();
    const add = (k, kind, n) => {
      if (!map.has(k)) map.set(k, { notes: [], reminders: [] });
      map.get(k)[kind].push(n);
    };
    for (const n of notes || []) {
      if ((!n.title && !n.content && !n.encrypted) || n.archived) continue;
      if (n[by]) add(dayKey(new Date(n[by])), 'notes', n);
      if (n.reminder_at) add(dayKey(new Date(n.reminder_at)), 'reminders', n);
    }
    return map;
  }, [notes, by]);

  const cells = useMemo(() => {
    const first = new Date(month);
    const startOffset = (first.getDay() + 6) % 7; // weeks start on Monday
    const start = new Date(first);
    start.setDate(1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [month]);

  const today = new Date();
  const sel = index.get(dayKey(day)) || { notes: [], reminders: [] };
  const open = (n) => navTransition('open', () => nav(`/note/${n.id}`, { state: { note: n } }));
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const upcoming = (notes || [])
    .filter((n) => n.reminder_at && !n.archived && new Date(n.reminder_at) >= today)
    .sort((a, b) => a.reminder_at.localeCompare(b.reminder_at))
    .slice(0, 5);

  const card = (n, reminder) => (
    <Card key={(reminder ? 'r' : 'n') + n.id}>
      <CardActionArea onClick={() => open(n)}>
        <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            {reminder && <AlarmOutlined fontSize="small" sx={{ color: 'primary.main' }} />}
            <Typography sx={{ fontWeight: 600, flex: 1 }} noWrap>
              {n.encrypted ? 'Locked note' : n.title || 'Untitled'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {new Date(reminder ? n.reminder_at : n[by]).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            </Typography>
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );

  return (
    <>
      <TopBar title="Calendar">
        <IconButton
          color="inherit"
          aria-label="Today"
          onClick={() => {
            const d = new Date();
            setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
            setDay(d);
          }}
        >
          <Today />
        </IconButton>
      </TopBar>
      <Box sx={{ p: 2, pb: 6, maxWidth: 760, mx: 'auto' }}>
        <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }}>
          <IconButton aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
            <ChevronLeft />
          </IconButton>
          <Typography variant="h6" sx={{ flex: 1, textAlign: 'center', fontWeight: 600 }}>
            {month.toLocaleDateString([], { month: 'long', year: 'numeric' })}
          </Typography>
          <IconButton aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
            <ChevronRight />
          </IconButton>
        </Stack>
        <ToggleButtonGroup exclusive size="small" value={by} onChange={(_, v) => v && setBy(v)} color="primary" sx={{ mb: 1.5, display: 'flex', justifyContent: 'center' }}>
          <ToggleButton value="updated_at">Edited</ToggleButton>
          <ToggleButton value="created_at">Created</ToggleButton>
        </ToggleButtonGroup>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }} role="grid" aria-label="Month">
          {weekdays.map((w) => (
            <Typography key={w} variant="caption" color="text.secondary" align="center" sx={{ py: 0.5 }}>
              {w}
            </Typography>
          ))}
          {cells.map((d) => {
            const e = index.get(dayKey(d));
            const inMonth = d.getMonth() === month.getMonth();
            const isSel = sameDay(d, day);
            const isToday = sameDay(d, today);
            return (
              <ButtonBase
                key={d.toISOString()}
                onClick={() => setDay(d)}
                aria-label={`${d.toDateString()}: ${e?.notes.length || 0} notes, ${e?.reminders.length || 0} reminders`}
                aria-selected={isSel}
                sx={{
                  aspectRatio: '1',
                  borderRadius: '12px',
                  flexDirection: 'column',
                  gap: 0.5,
                  bgcolor: isSel ? 'accent.main' : 'transparent',
                  color: isSel ? 'accent.contrastText' : inMonth ? 'text.primary' : 'text.disabled',
                  outline: isToday && !isSel ? '2px solid' : 'none',
                  outlineColor: 'primary.main',
                  transition: 'background-color 150ms',
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: isToday ? 700 : 400 }}>
                  {d.getDate()}
                </Typography>
                <Stack direction="row" spacing={0.4} sx={{ height: 6 }}>
                  {e?.notes.length > 0 && <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: isSel ? 'accent.contrastText' : 'text.secondary' }} />}
                  {e?.reminders.length > 0 && <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: isSel ? 'accent.contrastText' : 'primary.main' }} />}
                </Stack>
              </ButtonBase>
            );
          })}
        </Box>
        <Stack direction="row" spacing={2} sx={{ mt: 1, justifyContent: 'center' }}>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'text.secondary' }} />
            <Typography variant="caption" color="text.secondary">
              Notes
            </Typography>
          </Stack>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main' }} />
            <Typography variant="caption" color="text.secondary">
              Reminders
            </Typography>
          </Stack>
        </Stack>

        <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 3, mb: 1 }}>
          {day.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
        </Typography>
        <Stack spacing={1}>
          {sel.reminders.map((n) => card(n, true))}
          {sel.notes.map((n) => card(n, false))}
          {!sel.reminders.length && !sel.notes.length && (
            <Typography variant="body2" color="text.secondary">
              Nothing on this day.
            </Typography>
          )}
        </Stack>
        {upcoming.length > 0 && (
          <>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 3, mb: 1 }}>
              Upcoming reminders
            </Typography>
            <Stack spacing={1}>
              {upcoming.map((n) => (
                <Box key={n.id}>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(n.reminder_at).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                  </Typography>
                  {card(n, true)}
                </Box>
              ))}
            </Stack>
          </>
        )}
      </Box>
    </>
  );
}
