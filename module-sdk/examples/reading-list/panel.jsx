// Beside a note: the books that are mentioned in it, and a button to add one that you are writing about.
import { Button, List, ListItem, ListItemText } from '@mui/material';
import Add from '@mui/icons-material/Add';
import MenuBook from '@mui/icons-material/MenuBookOutlined';
import { Empty, Load, Page, show, snack, start, t, useNote } from 'notes-kit/react';
import { BookDialog } from './BookDialog.jsx';
import { sorted, STATES, useBooks } from './books.js';
import { Stars } from './Stars.jsx';
import { texts } from './texts.js';

function Panel() {
  const all = useBooks();
  const here = useNote();
  const text = `${here.note?.title}\n${here.note?.content}`.toLowerCase();
  const books = sorted(all.books, 'title').filter((b) => text.includes(b.title.toLowerCase()));
  const add = async () => {
    const book = await show(BookDialog, { title: here.note.title });
    if (!book) return;
    all.add(book);
    snack(t('“{title}” is on your reading list', book));
  };
  const button = (
    <Button variant="outlined" startIcon={<Add />} onClick={add}>
      {t('Add a book')}
    </Button>
  );
  return (
    <Page>
      <Load from={[all, here]}>
        {books.length ? (
          <>
            <List disablePadding sx={{ mb: 2 }}>
              {books.map((book) => (
                <ListItem key={book.id} disableGutters>
                  <ListItemText primary={book.title} secondary={[book.author, t(STATES[book.state])].filter(Boolean).join(' · ')} />
                  {book.stars && <Stars readOnly size="small" value={book.stars} />}
                </ListItem>
              ))}
            </List>
            {button}
          </>
        ) : (
          <Empty icon={MenuBook} title={t('No book of yours is in this note')} action={button} />
        )}
      </Load>
    </Page>
  );
}

start(Panel, { texts });
