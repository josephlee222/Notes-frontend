// A small module that uses most of the kit: two pages, the app bar with a search, a menu, questions, Undo, what is kept for the person, and a panel beside
// notes (panel.jsx), in all the app's languages.
import { Pages, start } from 'notes-kit/react';
import { Book } from './Book.jsx';
import { Books } from './Books.jsx';
import { texts } from './texts.js';

start(() => <Pages books={Books} book={Book} />, { texts });
