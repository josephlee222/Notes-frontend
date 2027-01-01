import { List, ListItemButton, ListItemText, ListSubheader, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import DeleteOutline from '@mui/icons-material/DeleteOutlined';
import Edit from '@mui/icons-material/EditOutlined';
import { goBack, Load, momentText, Page, show, t, titleOf, TopBar, useNotes } from 'notes-kit/react';
import { ui } from 'notes-sdk';
import { BookDialog } from './BookDialog.jsx';
import { STATES, useBooks } from './books.js';
import { Stars } from './Stars.jsx';

export function Book({ id }) {
  const { books, change, remove } = useBooks();
  const book = books[id];
  if (!book) return null; // (deleted here a moment ago, or on another device)

  const edit = async () => {
    const fields = await show(BookDialog, { ...book, isNew: false });
    if (fields) change(id, fields);
  };
  const erase = () => {
    goBack();
    remove(id);
  };
  return (
    <Page>
      <TopBar
        title={book.title}
        actions={[{ id: 'edit', icon: Edit, label: t('Edit'), onPress: edit }]}
        menu={[{ label: t('Delete'), icon: DeleteOutline, danger: true, onPick: erase }]}
      />
      <Typography variant="h5" component="h1" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
        {book.title}
      </Typography>
      <Typography color="textSecondary">{book.author}</Typography>
      <Stack spacing={2} sx={{ my: 3, alignItems: 'flex-start' }}>
        <ToggleButtonGroup exclusive value={book.state} onChange={(e, state) => state && change(id, { state, done: state === 'done' ? Date.now() : null })}>
          {Object.keys(STATES).map((state) => (
            <ToggleButton key={state} value={state}>
              {t(STATES[state])}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {book.state === 'done' && <Stars size="large" value={book.stars || null} onChange={(e, stars) => change(id, { stars })} />}
        {book.done && <Typography color="textSecondary">{t('Read on {day}', { day: momentText(book.done) })}</Typography>}
      </Stack>
      <Mentions of={book.title} />
    </Page>
  );
}

/** The notes that have the book's title in them. */
function Mentions({ of }) {
  const found = useNotes({ query: of.slice(0, 200), limit: 10 }); // (the longest it takes)
  return (
    <Load from={found} empty={null}>
      <List subheader={<ListSubheader sx={{ bgcolor: 'transparent' }}>{t('In your notes')}</ListSubheader>}>
        {found.notes.map((note) => (
          <ListItemButton key={note.id} onClick={() => ui.openNote(note.id)}>
            <ListItemText primary={titleOf(note)} secondary={note.excerpt} slotProps={{ secondary: { noWrap: true } }} />
          </ListItemButton>
        ))}
      </List>
    </Load>
  );
}
