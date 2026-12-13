// Keyboard shortcuts, as listed in the ? dialog.
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
export const SHORTCUTS = [
  ['N  or  Alt+N', 'New note'],
  [`/  or  ${mod}+K`, 'Search notes'],
  ['?', 'Show keyboard shortcuts'],
  ['Esc', 'Close the note or clear selection'],
  [`${mod}+S`, 'Save and sync now'],
  [`${mod}+E`, 'Switch between rich text and Markdown'],
  [`${mod}+B  /  ${mod}+I`, 'Bold / italic'],
  [`${mod}+Shift+K`, 'Link to another note'],
  ['[[', 'Start a link to another note'],
];
