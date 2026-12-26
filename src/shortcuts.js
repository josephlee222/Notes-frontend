import { msg } from './i18n';

// Keyboard shortcuts, as listed in the ? dialog: the keys that do the same thing, and what they do.
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
export const SHORTCUTS = [
  [['N', 'Alt+N'], msg('New note')],
  [['/', `${mod}+K`], msg('Search notes')],
  [['?'], msg('Show keyboard shortcuts')],
  [['Esc'], msg('Close the note or clear selection')],
  [[`${mod}+S`], msg('Save and sync now')],
  [[`${mod}+E`], msg('Switch between rich text and Markdown')],
  [[`${mod}+B  /  ${mod}+I`], msg('Bold / italic')],
  [[`${mod}+Shift+K`], msg('Link to another note')],
  [['[['], msg('Start a link to another note')],
  [['Tab  /  Shift+Tab'], msg('Indent / outdent list items and code')],
  [['Esc, Tab'], msg('Go from the text to the next button')],
];
