import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, FormHelperText, MenuItem, Stack, TextField, Typography } from '@mui/material';
import SnoozeRounded from '@mui/icons-material/SnoozeRounded';
import { aboveKeyboard } from './edges';
import { useShell } from './shell';
import { ensurePush, pushState } from '../push';
import { dayTime, formatDate } from '../format';
import { isComposing } from '../keys';
import { canAnimate } from '../motion';
import { quickTimes } from '../reminderTimes';
import { choices, customDays, firstRing, formOf, isFirst, LAST, meetsShortMonths, readEvery, reminderOf, unchanged, withCustom, withDay, withMoment, withRepeat, withValue } from '../reminderForm';
import { dayName } from '../repeatText';
import { locale, t, tn, tx } from '../i18n';
import { useResetOn } from '../useReset';

const SPELT_OUT = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' };
const DAYS = [0, 1, 2, 3, 4, 5, 6];
const UNITS = [
  ['DAILY', (n) => tn(n, 'day', 'days', { ctx: 'every' })],
  ['WEEKLY', (n) => tn(n, 'week', 'weeks', { ctx: 'every' })],
  ['MONTHLY', (n) => tn(n, 'month', 'months', { ctx: 'every' })],
  ['YEARLY', (n) => tn(n, 'year', 'years', { ctx: 'every' })],
];

// Seven weekdays have no room side by side on a very small phone, or on any with large text. (Not a media query: there a rem is
// the browser's own text size, whatever the page's is.)
const NARROW = '@container (max-width: 17.4rem)';

const dialogSx = {
  // Seven weekdays side by side need the room on a phone, and so does the keyboard.
  '& .MuiDialog-paper': { m: { xs: 2, sm: 4 }, width: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' }, maxHeight: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' } },
  ...aboveKeyboard,
};

// When a rule rings that goes by the clocks of another zone.
function onOtherClocks({ at, zone }) {
  const name = new Intl.DateTimeFormat(locale(), { timeZone: zone, timeZoneName: 'longGeneric' }).formatToParts(at).find((p) => p.type === 'timeZoneName').value;
  return t('Notification at {time} ({zone})', { time: formatDate(new Date(at), { hour: 'numeric', minute: '2-digit', timeZone: zone }), zone: name });
}

/**
 * When a note reminds: onSave({ reminder_at, reminder_repeat }), both null to remove it. With mode="snooze" only until when
 * to snooze it: onSave({ reminder_at }), which leaves the rule it repeats by alone. Open it through lazyDialog.
 */
export default function ReminderDialog({ open, note, mode, onClose, onSave }) {
  const snooze = mode === 'snooze';
  const { toast } = useShell();
  const [begun, setBegun] = useState(null); // the form as it was when the window opened
  const [form, setForm] = useState(null);
  const [push, setPush] = useState('unknown');
  useResetOn([open, note?.id, mode], () => {
    if (!open) return;
    const now = formOf(snooze ? null : note);
    setBegun(now);
    setForm(now);
  });
  useEffect(() => {
    if (open) pushState().then(setPush);
  }, [open]);
  if (!form) return null;

  const repeats = form.repeat !== 'none';
  const asItWas = unchanged(form, begun);
  const first = firstRing(form);
  const helper = () => {
    if (repeats) return first ? (isFirst(form) ? t('First: {date}', { date: dayTime(first) }) : t('Next: {date}', { date: dayTime(first) })) : ' ';
    // The field's own format depends on the browser, so spell the date out underneath.
    return formatDate(new Date(form.value || NaN), SPELT_OUT) || ' ';
  };

  const save = async () => {
    const reminder = reminderOf(form);
    if (!reminder) {
      toast(t('Select a future time'));
      return;
    }
    if (snooze) onSave({ reminder_at: reminder.reminder_at });
    else if (note?.reminder_at && asItWas) onClose(); // (one that is snoozed stays so)
    else onSave(reminder);
    if (push !== 'subscribed') {
      const r = await ensurePush();
      if (r !== 'subscribed') toast(r === 'denied' ? t('Notifications blocked for this site') : t('Reminder saved. Notifications are off on this device.'));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" sx={dialogSx}>
      <DialogTitle>{snooze ? t('Snooze until') : t('Remind me')}</DialogTitle>
      <DialogContent sx={{ containerType: 'inline-size' }}>
        <Collapse in={!!begun.snoozed && asItWas}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', pb: 2, color: 'text.secondary' }}>
            <SnoozeRounded fontSize="small" />
            <Typography variant="body2">{t('Snoozed until {date}', { date: dayTime(begun.snoozed) })}</Typography>
          </Stack>
        </Collapse>
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
          {quickTimes().map((q) => (
            <Chip key={q.key} label={q.label} onClick={() => setForm(withMoment(form, quickTimes().find((now) => now.key === q.key).at))} />
          ))}
        </Stack>
        <TextField
          fullWidth
          type="datetime-local"
          label={t('Date and time')}
          value={form.value}
          onChange={(e) => setForm(withValue(form, e.target.value))}
          helperText={helper()}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: LAST }, formHelperText: { 'aria-live': repeats ? 'polite' : undefined } }}
          sx={{ mt: 2.5, '& .MuiInputBase-root': { fontSize: 'min(1rem, max(16px, 6cqi))' } }} // (large text: only as large as the date and the time fit in)
        />
        {!snooze && (
          <>
            <Collapse in={!!begun.elsewhere && asItWas}>
              <FormHelperText sx={{ mx: '14px', mt: 0.25 }}>{begun.elsewhere && onOtherClocks(begun.elsewhere)}</FormHelperText>
            </Collapse>
            <TextField
              select
              fullWidth
              label={t('Repeat')}
              value={form.repeat}
              onChange={(e) => setForm(withRepeat(form, e.target.value))}
              sx={{ mt: 2, '&& .MuiSelect-select': { whiteSpace: 'normal' } }}
            >
              {choices(form).map((c) => (
                <MenuItem key={c.key} value={c.key}>
                  {c.label}
                </MenuItem>
              ))}
            </TextField>
            <Custom open={form.repeat === 'custom'} form={form} onChange={setForm} />
            <Collapse in={meetsShortMonths(form)}>
              <FormHelperText sx={{ mx: '14px', mt: 0.5 }}>{t('Shorter months use the last day')}</FormHelperText>
            </Collapse>
            {push === 'denied' && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                {t('Notifications are blocked. Allow them in browser settings.')}
              </Alert>
            )}
            {push === 'unsupported' && (
              <Alert severity="info" sx={{ mt: 2 }}>
                {t("This browser can't show push notifications. Install the app to get reminders.")}
              </Alert>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        {!snooze && note?.reminder_at && (
          <Button color="inherit" onClick={() => onSave({ reminder_at: null, reminder_repeat: null })} sx={{ mr: 'auto' }}>
            {t('Remove')}
          </Button>
        )}
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={save} disabled={!form.value}>
          {snooze ? t('Snooze') : t('Save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** "Every [2] [weeks]", and on which weekdays. */
function Custom({ open, form, onChange }) {
  const ref = useRef(null);
  const show = () => ref.current?.scrollIntoView({ block: 'nearest', behavior: canAnimate() ? 'smooth' : 'auto' });
  const { freq, every } = form.custom || {};
  const on = customDays(form);
  return (
    <Collapse in={open} onEntered={show}>
      {form.custom && (
        <Box ref={ref} role="group" aria-label={t('Repeat')} sx={{ pt: 2 }}>
          <Typography component="div" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, whiteSpace: 'nowrap' }}>
            {tx('Every {n} {unit}', {
              n: <EveryField every={every} onChange={(n) => onChange(withCustom(form, { every: n }))} />,
              unit: (
                <TextField select size="small" value={freq} onChange={(e) => onChange(withCustom(form, { freq: e.target.value }))} slotProps={{ htmlInput: { 'aria-label': t('Unit') } }} sx={{ flex: '1 1 6.5rem' }}>
                  {UNITS.map(([value, name]) => (
                    <MenuItem key={value} value={value}>
                      {name(every)}
                    </MenuItem>
                  ))}
                </TextField>
              ),
            })}
          </Typography>
          <Collapse in={freq === 'WEEKLY'} onEntered={show}>
            <Box role="group" aria-label={t('Days')} sx={{ pt: 1.5, display: 'grid', gap: 0.5, gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', [NARROW]: { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' } }}>
              {DAYS.map((day) => (
                <DayChip key={day} day={day} on={on.includes(day)} last={on.length === 1} onClick={() => onChange(withDay(form, day))} />
              ))}
            </Box>
          </Collapse>
        </Box>
      )}
    </Collapse>
  );
}

const dayChip = {
  height: '2.5rem',
  borderRadius: '1.25rem',
  position: 'relative',
  '& .MuiChip-label': { px: 0, overflow: 'visible' },
  '&::after': { content: '""', position: 'absolute', inset: '0 -2px' }, // (on a small phone they are a little narrower than a finger)
};
const dayChipOn = { ...dayChip, '&, &:hover': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' } };

const DayChip = ({ day, on, last, onClick }) => (
  <Chip label={dayName(day)} aria-label={dayName(day, 'long')} aria-pressed={on} aria-disabled={on && last} variant={on ? 'filled' : 'outlined'} onClick={onClick} sx={on ? dayChipOn : dayChip} />
);

// Text, not type="number": there the browser hands over nothing for some of what is typed, and the wheel changes it.
function EveryField({ every, onChange }) {
  const [typed, setTyped] = useState(null); // until it is left: it may be empty, or no number yet
  const ref = useRef(null);
  // It stays in sight when a phone's keyboard comes and leaves less of the window.
  useEffect(() => {
    const input = ref.current;
    const size = new ResizeObserver(() => document.activeElement === input && input.scrollIntoView({ block: 'nearest' }));
    size.observe(input.closest('.MuiDialogContent-root'));
    return () => size.disconnect();
  }, []);
  const type = (text) => {
    setTyped(text);
    const n = readEvery(text);
    if (n) onChange(n);
  };
  const onKeyDown = (e) => {
    const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!by || isComposing(e)) return;
    e.preventDefault();
    setTyped(null);
    onChange(Math.min(99, Math.max(1, every + by)));
  };
  return (
    <TextField
      size="small"
      inputRef={ref}
      value={typed ?? String(every)}
      onChange={(e) => type(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => setTyped(null)}
      onKeyDown={onKeyDown}
      autoComplete="off"
      slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 2, 'aria-label': t('Repeat every') } }}
      sx={{ width: '4rem', '& input': { textAlign: 'center' } }}
    />
  );
}
