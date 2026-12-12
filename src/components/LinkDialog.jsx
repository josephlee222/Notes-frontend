import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';

// Add or change a link in the rich text editor. `text` is asked for only when nothing is selected.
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
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{initial?.href ? 'Edit link' : 'Add link'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {askText && <TextField label="Text" value={text} onChange={(e) => setText(e.target.value)} fullWidth />}
          <TextField
            autoFocus
            label="Web address"
            placeholder="example.com"
            value={href}
            onChange={(e) => setHref(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                save();
              }
            }}
            slotProps={{ htmlInput: { inputMode: 'url', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false } }}
            fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        {initial?.href && (
          <>
            <Button color="error" onClick={onRemove}>
              Remove
            </Button>
            <Button color="inherit" component="a" href={initial.href} target="_blank" rel="noopener noreferrer" sx={{ mr: 'auto' }}>
              Open
            </Button>
          </>
        )}
        <Button color="inherit" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="contained" disabled={!fixed} onClick={save}>
          {initial?.href ? 'Save' : 'Add'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
