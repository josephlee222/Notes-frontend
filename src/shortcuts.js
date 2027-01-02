import { msg } from './i18n';

// Keyboard shortcuts, as listed in the ? dialog: the keys that do the same thing, and what they do.
export const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
export const SHORTCUTS = [
  [['N', 'Alt+N'], msg('New note')],
  [['/', `${MOD}+K`], msg('Search notes')],
  [['?'], msg('Show keyboard shortcuts')],
  [['Esc'], msg('Close note / clear selection')],
  [[`${MOD}+S`], msg('Save and sync')],
  [[`${MOD}+E`], msg('Toggle rich text / Markdown')],
  [[`${MOD}+Z  /  ${MOD}+Shift+Z`], msg('Undo / redo')],
  [[`${MOD}+B  /  ${MOD}+I`], msg('Bold / italic')],
  [[`${MOD}+Shift+S`], msg('Strikethrough')],
  [['Ctrl+`'], msg('Code')],
  [[`${MOD}+Alt+1  /  2  /  3`], msg('Large / medium / small heading')],
  [[`${MOD}+Shift+K`, '[['], msg('Link to note')],
  [['Alt+Enter'], msg('Open link at cursor')],
  [['Tab  /  Shift+Tab'], msg('Indent / outdent')],
  [['Alt+↑  /  Alt+↓'], msg('Move checklist item up / down')],
  [[`${MOD}+Enter`], msg('Tick / untick checklist item')],
  [['Esc, Tab'], msg('Move focus out of editor')],
  [['←  /  →', '+  /  -  /  0'], msg('Previous / next image, zoom')],
];
