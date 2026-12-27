import { connect, notes, ui } from './notes-sdk.js';

const title = document.querySelector('#title');
const list = document.querySelector('#list');

function row(note) {
  const button = document.createElement('button');
  button.textContent = note.locked ? 'Locked note' : note.title || note.excerpt || 'Untitled';
  button.addEventListener('click', () => ui.openNote(note.id));
  return button;
}

await connect(); // says hello to the app, which then shows this page in its own colours
try {
  const { notes: latest } = await notes.list({ limit: 5 });
  title.textContent = latest.length ? 'Your latest notes' : 'No notes yet';
  list.append(...latest.map(row));
} catch (error) {
  title.textContent = error.message;
}
