import { List, ListItemButton, ListItemText } from '@mui/material';
import { Load, Page, relativeText, start, titleOf, useNotes } from 'notes-kit/react';
import { ui } from 'notes-sdk';

function Hello() {
  const latest = useNotes({ limit: 5 });
  return (
    <Page>
      <Load from={latest}>
        <List>
          {latest.notes.map((note) => (
            <ListItemButton key={note.id} onClick={() => ui.openNote(note.id)}>
              <ListItemText primary={titleOf(note)} secondary={relativeText(note.edited_at)} />
            </ListItemButton>
          ))}
        </List>
      </Load>
    </Page>
  );
}

start(Hello);
