import { useEffect, useState } from 'react';
import { Alert, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import { useShell } from './shell';
import { ensurePush, pushState } from '../push';
import { formatDate } from '../format';
import { quickTimes } from '../reminderTimes';
import { t } from '../i18n';
import { useResetOn } from '../useReset';

function toLocalInput(iso) {
  let d = new Date(iso || NaN);
  if (isNaN(d)) d = new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * When a note reminds: onSave({ reminder_at, reminder_repeat }), both null to remove it. With mode="snooze" only until when
 * to snooze it: onSave({ reminder_at }), which leaves the rule it repeats by alone. Open it through lazyDialog.
 */
export default function ReminderDialog({ open, note, mode, onClose, onSave }) {
  const snooze = mode === 'snooze';
  const { toast } = useShell();
  const [value, setValue] = useState('');
  const [push, setPush] = useState('unknown');
  useResetOn([open, note?.id, mode], () => {
    if (open) setValue(toLocalInput(snooze ? null : note?.reminder_at));
  });
  useEffect(() => {
    if (open) pushState().then(setPush);
  }, [open]);

  const save = async () => {
    const d = new Date(value);
    if (isNaN(d)) return;
    if (d < new Date()) {
      toast(t('Pick a time in the future'));
      return;
    }
    onSave(snooze ? { reminder_at: d.toISOString() } : { reminder_at: d.toISOString(), reminder_repeat: note?.reminder_repeat || null });
    if (push !== 'subscribed') {
      const r = await ensurePush();
      if (r !== 'subscribed') toast(r === 'denied' ? t('Notifications are blocked for this site') : t('Reminder saved. Notifications will be set up when you are online.'));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{snooze ? t('Snooze until') : t('Remind me')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            {quickTimes().map((q) => (
              <Chip key={q.key} label={q.label} onClick={() => setValue(toLocalInput(q.at))} />
            ))}
          </Stack>
          <TextField
            type="datetime-local"
            label={t('Date and time')}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            // The field's own format depends on the browser, so spell the date out underneath.
            helperText={value && !isNaN(new Date(value)) ? formatDate(new Date(value), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : ' '}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          {push === 'denied' && (
            <Alert severity="warning">{t('Notifications are blocked. Allow them in your browser settings to get reminders.')}</Alert>
          )}
          {push === 'unsupported' && (
            <Alert severity="info">{t("This browser can't show push notifications. Install the app to get reminders.")}</Alert>
          )}
        </Stack>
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
        <Button variant="contained" onClick={save}>
          {snooze ? t('Snooze') : t('Save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
