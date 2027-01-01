import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import { t } from 'notes-kit/react';

/** Asks for a book: await show(BookDialog, book) gives its { title, author }, or null. */
export function BookDialog({ open, close, title = '', author = '', isNew = true }) {
  const [book, setBook] = useState({ title, author });
  const save = (e) => {
    e.preventDefault();
    if (book.title.trim()) close({ title: book.title.trim(), author: book.author.trim() });
  };
  const field = (name) => ({ value: book[name], onChange: (e) => setBook({ ...book, [name]: e.target.value }), fullWidth: true, autoComplete: 'off' });
  return (
    <Dialog open={open} onClose={() => close()} fullWidth maxWidth="xs" slotProps={{ paper: { component: 'form', onSubmit: save } }}>
      <DialogTitle>{isNew ? t('Add a book') : t('Edit')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label={t('Title')} autoFocus required {...field('title')} />
          <TextField label={t('Author')} {...field('author')} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={() => close()}>
          {t('Cancel')}
        </Button>
        <Button type="submit" variant="contained" disabled={!book.title.trim()}>
          {isNew ? t('Add') : t('Save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
