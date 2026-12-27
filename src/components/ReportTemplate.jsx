import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Radio, RadioGroup, TextField, Typography } from '@mui/material';
import { Api } from '../api';
import { useShell } from './shell';
import { t } from '../i18n';
import { OTHER, REASONS, reportOf, TEXT_MAX } from '../templateReports';

/** Why a template should not be in the marketplace, for the admins (Admin › Marketplace). Not in the templates module, as
 *  that is kept for offline use, and reporting needs the internet. */
export default function ReportTemplate({ template, open, onClose }) {
  const { toast } = useShell();
  const [reason, setReason] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await Api.report(template.id, reportOf(reason, text));
      toast(t('Thanks, an admin will take a look'));
      onClose();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="report-title" slotProps={{ paper: { component: 'form', onSubmit: send } }}>
      <DialogTitle id="report-title">{t('What is wrong with this template?')}</DialogTitle>
      <DialogContent>
        <RadioGroup aria-labelledby="report-title" value={reason} onChange={(e) => setReason(e.target.value)}>
          {REASONS.map((r) => (
            <FormControlLabel key={r} value={r} control={<Radio />} label={t(r)} sx={{ minHeight: 44 }} />
          ))}
        </RadioGroup>
        <TextField
          label={t('More about it')}
          value={text}
          onChange={(e) => setText(e.target.value)}
          required={reason === OTHER}
          multiline
          minRows={2}
          maxRows={6}
          fullWidth
          sx={{ mt: 1.5 }}
          slotProps={{ htmlInput: { maxLength: TEXT_MAX } }}
        />
        <Typography variant="body2" color="textSecondary" sx={{ mt: 1.5 }}>
          {t('Only the admins see this.')}
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mt: 1.5, borderRadius: '12px' }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button type="submit" variant="contained" disabled={busy || !reason || (reason === OTHER && !text.trim())}>
          {t('Send report')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
