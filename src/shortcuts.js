import { msg } from './i18n';

// Keyboard shortcuts, as listed in the ? dialog: the keys that do the same thing, and what they do.
export const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
export const SHORTCUTS = [
  [['N', 'Alt+N'], msg('New note')],
  [['/', `${MOD}+K`], msg('Search notes')],
  [['?'], msg('Show keyboard shortcuts')],
  [['Esc'], msg('Close the note or clear selection')],
  [[`${MOD}+S`], msg('Save and sync now')],
  [[`${MOD}+E`], msg('Switch between rich text and Markdown')],
  [[`${MOD}+Z  /  ${MOD}+Shift+Z`], msg('Undo / redo')],
  [[`${MOD}+B  /  ${MOD}+I`], msg('Bold / italic')],
  [[`${MOD}+Shift+S`], msg('Strikethrough')],
  [['Ctrl+`'], msg('Code')],
  [[`${MOD}+Alt+1  /  2  /  3`], msg('Large, medium or small heading')],
  [[`${MOD}+Shift+K`], msg('Link to another note')],
  [['[['], msg('Start a link to another note')],
  [['Alt+Enter'], msg('Open the link at the cursor')],
  [['Tab  /  Shift+Tab'], msg('Indent / outdent list items and code')],
  [['Alt+↑  /  Alt+↓'], msg('Move a checklist item up / down')],
  [[`${MOD}+Enter`], msg('Tick or untick a checklist item')],
  [['Esc, Tab'], msg('Go from the text to the next button')],
  [['←  /  →', '+  /  -  /  0'], msg('Next or previous picture, or zoom, while one is open')],
];
