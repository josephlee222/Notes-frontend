import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Api } from '../api';
import { t } from '../i18n';
import { categoryName } from '../modules/templates/categories';
import { CATEGORIES } from '../templateCategories';
import { useShell } from './shell';

/** Puts one of the person's templates in the marketplace, once. Not in the templates module, as that is kept for offline
 *  use, and publishing needs the internet. template: the note it is, kept while the window closes. */
export default function PublishTemplate({ template, open, onClose }) {
  const { toast } = useShell();
  const [form, setForm] = useState({ title: template.title || '', description: '', category: 'other' });
  const [busy, setBusy] = useState(false);
  const publish = async () => {
    setBusy(true);
    try {
      // Without its labels: the dialog doesn't show them, and how people sort their notes is private.
      await Api.publish({ ...form, content: template.content, color: template.color || null });
      toast(t('Published to the marketplace'));
      onClose();
    } catch (e) {
      toast(e.status === 0 ? t('Publishing needs an internet connection') : e.message);
    }
    setBusy(false);
  };
  return (
    <Dialog open={open} onClose={() => busy || onClose()} fullWidth maxWidth="xs">
      <DialogTitle>{t('Publish to the marketplace')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="textSecondary">
            {t('Everyone using Cloud Notepad will be able to see and copy this template. Your display name is shown as the author.')}
          </Typography>
          <TextField label={t('Title')} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <TextField label={t('Description')} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} multiline minRows={2} />
          <TextField select label={t('Category')} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} sx={{ '& .MuiSelect-select': { textTransform: 'capitalize' } }}>
            {CATEGORIES.map((c) => (
              <MenuItem key={c} value={c} sx={{ textTransform: 'capitalize' }}>
                {categoryName(c)}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" disabled={busy} onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" disabled={busy || !form.title.trim()} onClick={publish}>
          {t('Publish')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
