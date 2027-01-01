import { useMemo, useState } from 'react';
import { Fab, List, ListItemButton, ListItemText, ListSubheader } from '@mui/material';
import Add from '@mui/icons-material/Add';
import MenuBook from '@mui/icons-material/MenuBookOutlined';
import Sort from '@mui/icons-material/Sort';
import { Empty, Load, openPage, Page, show, t, TopBar, useStored } from 'notes-kit/react';
import { BookDialog } from './BookDialog.jsx';
import { sorted, SORTS, STATES, useBooks } from './books.js';
import { Stars } from './Stars.jsx';

export function Books() {
  const all = useBooks();
  const settings = useStored('settings', { sort: 'at' });
  const [query, setQuery] = useState('');
  const { sort } = settings.value;
  const list = useMemo(() => sorted(all.books, sort), [all.books, sort]);
  const words = query.toLowerCase().trim();
  const found = list.filter((b) => `${b.title} ${b.author || ''}`.toLowerCase().includes(words));

  const add = async () => {
    const book = await show(BookDialog, { title: query });
    if (book) openPage('book', { id: all.add(book) });
  };
  return (
    <Page
      fab={
        <Fab color="primary" aria-label={t('Add a book')} onClick={add}>
          <Add />
        </Fab>
      }
    >
      <TopBar
        title={t('Reading list')}
        search={list.length ? { placeholder: t('Search your books'), value: query, onInput: setQuery } : null}
        actions={[
          {
            id: 'sort',
            icon: Sort,
            label: t('Sort'),
            menu: Object.keys(SORTS).map((by) => ({ label: t(SORTS[by]), checked: by === sort, onPick: () => settings.set((now) => ({ ...now, sort: by })) })),
          },
        ]}
      />
      <Load from={[all, settings]}>
        {!list.length && (
          <Empty icon={MenuBook} title={t('What would you like to read?')}>
            {t('Add a book with the button below.')}
          </Empty>
        )}
        {!!list.length && !found.length && <Empty title={t('No book is called that')} />}
        {Object.keys(STATES).map((state) => (
          <Shelf key={state} title={t(STATES[state])} books={found.filter((b) => b.state === state)} />
        ))}
      </Load>
    </Page>
  );
}

function Shelf({ title, books }) {
  if (!books.length) return null;
  return (
    <List subheader={<ListSubheader sx={{ bgcolor: 'transparent', position: 'static' }}>{title}</ListSubheader>}>
      {books.map((book) => (
        <ListItemButton key={book.id} onClick={() => openPage('book', { id: book.id })}>
          <ListItemText primary={book.title} secondary={book.author} sx={{ overflowWrap: 'anywhere' }} />
          {book.stars && <Stars readOnly size="small" value={book.stars} />}
        </ListItemButton>
      ))}
    </List>
  );
}
