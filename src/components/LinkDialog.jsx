import { useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import { t } from '../i18n';
import { isEnter } from '../keys';
import { canOpen } from '../markdown/addresses';

// Add or change a link in the rich text editor. `text` is asked for only when nothing is selected. The page gives the focus
// back when it closes.
export default function LinkDialog({ open, initial, onClose, onSave, onRemove }) {
  const [href, setHref] = useState('');
  const [text, setText] = useState('');
  const [was, setWas] = useState(false);
  if (open !== was) {
    setWas(open);
    if (open) {
      setHref(initial?.href || '');
      setText('');
    }
  }
  const askText = open && !initial?.hasText;
  const url = href.trim();
  const fixed = url && !/^[a-z][a-z0-9+.-]*:/i.test(url) && !url.startsWith('/') && !url.startsWith('#') ? `https://${url}` : url;
  const save = () => fixed && onSave({ href: fixed, text: text.trim() || null });
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" disableRestoreFocus>
      <DialogTitle>{initial?.href ? t('Edit link') : t('Add link')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {askText && <TextField label={t('Text')} value={text} onChange={(e) => setText(e.target.value)} fullWidth />}
          <TextField
            autoFocus
            label={t('Web address')}
            placeholder="example.com" // i18n-ignore
            value={href}
            onChange={(e) => setHref(e.target.value)}
            onKeyDown={(e) => {
              if (isEnter(e)) {
                e.preventDefault();
                save();
              }
            }}
            slotProps={{ htmlInput: { inputMode: 'url', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false } }}
            fullWidth
          />
        </Stack>
      </DialogContent>
      {/* (All in one row on a large phone. On a narrower one or with large text in two, the ones about the link that is there first.) */}
      <DialogActions disableSpacing sx={{ flexWrap: 'wrap', rowGap: 1, '& .MuiButton-text': { px: 2 } }}>
        {initial?.href && (
          <Box sx={{ display: 'flex', mr: 'auto' }}>
            <Button color="error" onClick={onRemove}>
              {t('Remove')}
            </Button>
            <Button color="inherit" component="a" href={initial.href} disabled={!canOpen(initial.href)} target="_blank" rel="noopener noreferrer">
              {t('Open')}
            </Button>
          </Box>
        )}
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Button color="inherit" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button variant="contained" disabled={!fixed} onClick={save}>
            {initial?.href ? t('Save') : t('Add')}
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
