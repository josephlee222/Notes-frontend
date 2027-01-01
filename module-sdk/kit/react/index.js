// Pages made with React and MUI: the app's own look, the app bar, notes and storage as hooks, and menus, questions and messages that are one call.
//
//   import { List, ListItemButton, ListItemText } from '@mui/material';
//   import { Load, start, TopBar, useNotes } from 'notes-kit/react';
//
// What has no component in it (t, dates, trouble, keys, kept) is that of the plain kit. README.md lists it all.
export { start } from './start.js';
export { TopBar } from './bar.js';
export { Page, Pages } from './pages.jsx';
export { goBack, openPage } from './stack.js';
export { Empty, Load } from './states.jsx';
export { Icon } from './icon.jsx';
export { outlineOf } from './outline.js';
export { ask, confirm, hideSnack, openMenu, show, snack } from './feedback.js';
export { useBlock, useLabels, useLoad, useModule, useNote, useNotes, useStored, useToday } from './data.js';

export * from '../dates.js';
export { copyText, say } from '../elements.js';
export * from '../kept.js';
export * from '../keys.js';
export * from '../motion.js';
export * from '../texts.js';
