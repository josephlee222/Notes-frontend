import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, InputBase } from '@mui/material';
import { t } from '../../i18n';
import { isEnter } from '../../keys';

// A small dialog for editing the source of something drawn in the note: maths, a diagram, Markdown
// the editor shows as it was typed. `preview` (optional) renders the draft under the box.
export default function SourceDialog({ open, title, value, onClose, onSave, preview, mono = true, label }) {
  const [draft, setDraft] = useState(value);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setDraft(value);
  }
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <InputBase
          autoFocus
          multiline
          minRows={2}
          maxRows={14}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (isEnter(e) && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              onSave(draft);
            }
          }}
          inputProps={{ 'aria-label': label || title, spellCheck: false }}
          sx={(theme) => ({
            width: '100%',
            p: 1.5,
            borderRadius: '12px',
            bgcolor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.100',
            fontFamily: mono ? 'ui-monospace, "Roboto Mono", monospace' : 'inherit',
            fontSize: '0.875rem',
          })}
        />
        {preview && draft.trim() && preview(draft)}
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={() => onSave(draft)}>
          {t('Done')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
